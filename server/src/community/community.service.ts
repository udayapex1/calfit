import { Injectable } from '@nestjs/common';
import { fromDateOnly, istDateString } from '../common/profile/age.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { tooMany } from '../gyms/gym-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly } from '../social/social-errors.js';
import { adultBornBy, friendOf, reachable } from '../social/visibility.js';
import { chatClosed, messageNotFound, notAdmin, notInGym } from './community-errors.js';
import { MAX_MESSAGES_PER_HOUR, MEMBERS_SHOWN, PAGE_SIZE, REPORTS_TO_HIDE } from './community.constants.js';
import type { PageQuery } from './community.schemas.js';

const PERSON = { id: true, name: true, username: true, avatarUrl: true } as const;
type PersonRow = { id: string; name: string | null; username: string | null; avatarUrl: string | null };
const lite = (u: PersonRow) => ({ userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl });
type Role = 'OWNER' | 'TRAINER' | 'MEMBER';
const STAFF = new Set<Role>(['OWNER', 'TRAINER']);

// A gym's community (docs: CALFIT logic, Community): its members, mutuals first, and one chat for the whole gym.
// Members write while the owner allows it; the owner and trainers always can. Adults only, like everything social.
// The chat is not pushed: it would be too much for a whole gym. The app shows what is new in the Community tab.
@Injectable()
export class CommunityService {
  constructor(private readonly prisma: PrismaService) {}

  async page(me: string, gymId: string) {
    const { gym, roles } = await this.enter(me, gymId);
    const chat = await this.chatOf(gym.id);
    const [members, friends, notice, read, challenges] = await Promise.all([
      this.prisma.gymMember.findMany({ where: { gymId: gym.id, status: 'ACTIVE', userId: { not: null }, user: this.visibleTo(me) }, select: { userId: true }, distinct: ['userId'] }),
      this.prisma.user.findMany({ where: { ...reachable(me), ...friendOf(me), gymMemberships: { some: { gymId: gym.id, status: 'ACTIVE' } } }, select: PERSON, take: 50 }),
      this.prisma.broadcast.findFirst({ where: { gymId: gym.id, sentAt: { not: null } }, orderBy: { createdAt: 'desc' }, select: { title: true, body: true, createdAt: true } }),
      this.prisma.chatRead.findUnique({ where: { chatId_userId: { chatId: chat.id, userId: me } } }),
      this.prisma.groupChallenge.count({ where: { scope: 'GYM', gymId: gym.id, endDate: { gte: fromDateOnly(istDateString()) } } }),
    ]);
    const unread = await this.prisma.message.count({ where: { ...(await this.shownTo(me)), chatId: chat.id, createdAt: { gt: read?.lastReadAt ?? new Date(0) }, senderId: { not: me } } });
    const admin = roles.some((r) => STAFF.has(r));
    return {
      gym: { gymId: gym.id, name: gym.name, city: gym.city },
      memberCount: members.length,
      mutuals: { count: friends.length, people: friends.slice(0, 3).map(lite) },
      isAdmin: admin,
      isOwner: roles.includes('OWNER'),
      chat: { allowed: gym.memberChat, canWrite: admin || gym.memberChat, unread: Math.min(unread, 99) },
      notice: notice ? { title: notice.title, body: notice.body, at: notice.createdAt.toISOString() } : null,
      activeChallenges: challenges,
    };
  }

  // Everyone in the gym, mutuals first, then by streak.
  async members(me: string, gymId: string) {
    const { gym } = await this.enter(me, gymId);
    const rows = await this.prisma.gymMember.findMany({
      where: { gymId: gym.id, status: 'ACTIVE', userId: { not: null }, user: this.visibleTo(me) },
      select: { userId: true, role: true, user: { select: { ...PERSON, streak: { select: { currentStreak: true } } } } },
    });
    const ids = [...new Set(rows.map((r) => r.userId!))];
    const [friends, inToday] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: ids }, ...friendOf(me) }, select: { id: true } }),
      this.prisma.checkIn.findMany({ where: { gymId: gym.id, userId: { in: ids }, voidedAt: null, checkInDate: fromDateOnly(istDateString()) }, select: { userId: true } }),
    ]);
    const mutual = new Set(friends.map((f) => f.id));
    const today = new Set(inToday.map((c) => c.userId));
    const people = new Map<string, { person: ReturnType<typeof lite>; role: Role; streak: number; inToday: boolean; mutual: boolean; isMe: boolean }>();
    for (const r of rows) {
      const seen = people.get(r.userId!);
      const role = r.role as Role;
      // Someone who both trains and works out here shows as staff.
      if (seen && !STAFF.has(role)) continue;
      people.set(r.userId!, { person: lite(r.user!), role, streak: r.user!.streak?.currentStreak ?? 0, inToday: today.has(r.userId!), mutual: mutual.has(r.userId!), isMe: r.userId === me });
    }
    const items = [...people.values()].sort((a, b) => Number(b.mutual) - Number(a.mutual) || b.streak - a.streak || (a.person.name ?? '').localeCompare(b.person.name ?? ''));
    return { items: items.slice(0, MEMBERS_SHOWN), total: items.length };
  }

  async messages(me: string, gymId: string, page: PageQuery) {
    const { gym } = await this.enter(me, gymId);
    const chat = await this.chatOf(gym.id);
    const where = { ...(await this.shownTo(me)), chatId: chat.id };
    const after = page.after ? new Date(page.after) : null;
    const before = page.before ? new Date(page.before) : null;
    const rows = after
      ? await this.prisma.message.findMany({ where: { ...where, createdAt: { gt: after } }, orderBy: { createdAt: 'asc' }, take: PAGE_SIZE })
      : (await this.prisma.message.findMany({ where: { ...where, ...(before ? { createdAt: { lt: before } } : {}) }, orderBy: { createdAt: 'desc' }, take: PAGE_SIZE + 1 })).reverse();
    const more = !after && rows.length > PAGE_SIZE;
    const shown = more ? rows.slice(1) : rows;
    const senders = [...new Set(shown.flatMap((m) => (m.senderId ? [m.senderId] : [])))];
    const [people, staff, friends] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: senders } }, select: PERSON }),
      this.prisma.gymMember.findMany({ where: { gymId: gym.id, status: 'ACTIVE', userId: { in: senders }, role: { in: ['OWNER', 'TRAINER'] } }, select: { userId: true, role: true } }),
      this.prisma.user.findMany({ where: { id: { in: senders }, ...friendOf(me) }, select: { id: true } }),
    ]);
    const byId = new Map(people.map((p) => [p.id, p]));
    const roleOf = new Map(staff.map((s) => [s.userId!, s.role as Role]));
    const mutual = new Set(friends.map((f) => f.id));
    return {
      items: shown.map((m) => ({
        messageId: m.id,
        sender: m.senderId && byId.has(m.senderId) ? lite(byId.get(m.senderId)!) : null,
        role: m.senderId ? (roleOf.get(m.senderId) ?? 'MEMBER') : null,
        mutual: !!m.senderId && mutual.has(m.senderId),
        isMine: m.senderId === me,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      })),
      hasMore: more,
    };
  }

  async send(me: string, gymId: string, text: string) {
    const { gym, roles } = await this.enter(me, gymId);
    if (!gym.memberChat && !roles.some((r) => STAFF.has(r))) throw chatClosed();
    const chat = await this.chatOf(gym.id);
    const recent = await this.prisma.message.count({ where: { chatId: chat.id, senderId: me, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    if (recent >= MAX_MESSAGES_PER_HOUR) throw tooMany('TOO_MANY_MESSAGES', 'You sent many messages this hour. Take a short break.');
    const now = new Date();
    const row = await this.prisma.$transaction(async (tx) => {
      const m = await tx.message.create({ data: { chatId: chat.id, senderId: me, kind: 'TEXT', body: text, createdAt: now } });
      await tx.chat.update({ where: { id: chat.id }, data: { lastMessageAt: now } });
      await tx.chatRead.upsert({ where: { chatId_userId: { chatId: chat.id, userId: me } }, create: { chatId: chat.id, userId: me, lastReadAt: now }, update: { lastReadAt: now } });
      return m;
    });
    const person = await this.prisma.user.findUniqueOrThrow({ where: { id: me }, select: PERSON });
    return { messageId: row.id, sender: lite(person), role: roles.find((r) => STAFF.has(r)) ?? 'MEMBER', mutual: false, isMine: true, body: row.body, createdAt: row.createdAt.toISOString() };
  }

  async read(me: string, gymId: string) {
    const { gym } = await this.enter(me, gymId);
    const chat = await this.chatOf(gym.id);
    const now = new Date();
    await this.prisma.chatRead.upsert({ where: { chatId_userId: { chatId: chat.id, userId: me } }, create: { chatId: chat.id, userId: me, lastReadAt: now }, update: { lastReadAt: now } });
  }

  // My own message, or anyone's for the owner and trainers.
  async remove(me: string, gymId: string, messageId: string) {
    const { gym, roles } = await this.enter(me, gymId);
    const chat = await this.chatOf(gym.id);
    const row = isUuid(messageId) ? await this.prisma.message.findFirst({ where: { id: messageId, chatId: chat.id, hiddenAt: null } }) : null;
    if (!row || (row.senderId !== me && !roles.some((r) => STAFF.has(r)))) throw messageNotFound();
    await this.prisma.message.update({ where: { id: row.id }, data: { hiddenAt: new Date() } });
  }

  // Hidden for me at once; for everyone after a few reports. CALFIT sees every report.
  async report(me: string, gymId: string, messageId: string) {
    const { gym } = await this.enter(me, gymId);
    const chat = await this.chatOf(gym.id);
    const row = isUuid(messageId) ? await this.prisma.message.findFirst({ where: { id: messageId, chatId: chat.id, hiddenAt: null, senderId: { not: me } } }) : null;
    if (!row) throw messageNotFound();
    const already = await this.prisma.report.count({ where: { reporterId: me, targetType: 'MESSAGE', targetId: row.id } });
    if (!already) await this.prisma.report.create({ data: { reporterId: me, targetType: 'MESSAGE', targetId: row.id, reason: 'OTHER', details: `Gym ${gym.id}` } });
    const reports = await this.prisma.report.count({ where: { targetType: 'MESSAGE', targetId: row.id } });
    if (reports >= REPORTS_TO_HIDE) await this.prisma.message.update({ where: { id: row.id }, data: { hiddenAt: new Date() } });
    return { received: true };
  }

  async setChat(me: string, gymId: string, allowed: boolean) {
    const { gym, roles } = await this.enter(me, gymId);
    if (!roles.includes('OWNER')) throw notAdmin();
    await this.prisma.gym.update({ where: { id: gym.id }, data: { memberChat: allowed } });
    const chat = await this.chatOf(gym.id);
    await this.prisma.message.create({ data: { chatId: chat.id, kind: 'SYSTEM', body: allowed ? 'Everyone can write here again' : 'Only the owner and trainers can write here now' } });
    return { allowed };
  }

  // ---------------------------------------------------------------- helpers

  private async enter(me: string, gymId: string) {
    if (!isUuid(gymId)) throw notInGym();
    const adult = await this.prisma.user.count({ where: { id: me, status: 'ACTIVE', profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } } });
    if (!adult) throw adultsOnly();
    const roles = (await this.prisma.gymMember.findMany({ where: { gymId, userId: me, status: 'ACTIVE' }, select: { role: true } })).map((r) => r.role as Role);
    if (!roles.length) throw notInGym();
    const gym = await this.prisma.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true, city: true, memberChat: true } });
    if (!gym) throw notInGym();
    return { gym, roles };
  }

  private async chatOf(gymId: string) {
    const found = await this.prisma.chat.findUnique({ where: { gymId } });
    if (found) return found;
    try {
      return await this.prisma.chat.create({ data: { kind: 'GYM', gymId } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return this.prisma.chat.findUniqueOrThrow({ where: { gymId } });
    }
  }

  // Adults with a finished profile and no block either way, and me.
  private visibleTo(me: string) {
    return { OR: [{ id: me }, reachable(me)] };
  }

  // Not removed, not reported by me, and not from someone blocked either way.
  private async shownTo(me: string) {
    const reported = await this.prisma.report.findMany({ where: { reporterId: me, targetType: 'MESSAGE' }, select: { targetId: true } });
    return {
      hiddenAt: null,
      OR: [{ senderId: null }, { sender: this.visibleTo(me) }],
      ...(reported.length ? { id: { notIn: reported.map((r) => r.targetId) } } : {}),
    };
  }
}
