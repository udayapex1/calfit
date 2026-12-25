import { Injectable, Logger } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { istDayStart } from '../common/ist-boundaries.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import { holidayRule } from '../check-ins/streak-engine.js';
import type { IsExcused } from '../check-ins/streak-engine.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { ChatsService } from '../chats/chats.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { NotificationInput } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly, personNotFound } from '../social/social-errors.js';
import { adultBornBy, reachable } from '../social/visibility.js';
import { lite, PERSON } from './buddies.service.js';
import type { PersonLite } from './buddies.service.js';
import { anyExcused, completeDay, ringOrder, viewHomie } from './circle-rules.js';
import type { HomieState, HomieStatus } from './circle-rules.js';
import { CIRCLE_LOOKBACK_DAYS, MAX_CIRCLE_INVITES_PER_DAY, MAX_CIRCLES_SHOWN } from './together.constants.js';
import { inviteNotFound, notInCircle } from './together-errors.js';

export interface CirclePerson {
  person: PersonLite;
  isMe: boolean;
  isOwner: boolean;
  inToday: boolean;
  checkedInAt: string | null;
  pokedByMe: boolean;
}

export interface CircleView {
  owner: PersonLite;
  streak: { current: number; longest: number; status: HomieStatus };
  people: CirclePerson[]; // the ring: today's check-ins first, in order, then the rest
  done: number;
  total: number;
  complete: boolean;
}

type Row = { ownerId: string; current: number; longest: number; lastDate: Date | null; holdDate: Date | null };
const EMPTY = (ownerId: string): Row => ({ ownerId, current: 0, longest: 0, lastDate: null, holdDate: null });
const stateOf = (r: Row): HomieState => ({
  current: r.current,
  longest: r.longest,
  last: r.lastDate ? toDateOnly(r.lastDate) : null,
  hold: r.holdDate ? toDateOnly(r.holdDate) : null,
});
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'A homie';

// Circles of homies (docs: CALFIT logic, the centre button). Each person owns one circle: everyone who accepted their
// invite. The homie streak goes up on each day the whole circle checked in and resets after a day that was not
// complete. Adults only, like everything social, and never across a block.
@Injectable()
export class CirclesService {
  private readonly logger = new Logger(CirclesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly chats: ChatsService,
  ) {}

  // ---------------------------------------------------------------- reading

  // My circle, the invites both ways, and the circles I am in.
  async mine(me: string) {
    const [circle, invited, incoming, joined] = await Promise.all([
      this.circle(me, me),
      this.prisma.circleMember.findMany({
        where: { ownerId: me, status: 'PENDING', member: reachable(me) },
        orderBy: { createdAt: 'desc' },
        select: { id: true, createdAt: true, member: { select: PERSON } },
      }),
      this.prisma.circleMember.findMany({
        where: { memberId: me, status: 'PENDING', owner: reachable(me) },
        orderBy: { createdAt: 'desc' },
        select: { id: true, createdAt: true, owner: { select: PERSON } },
      }),
      this.prisma.circleMember.findMany({
        where: { memberId: me, status: 'ACCEPTED', owner: reachable(me) },
        orderBy: { joinedAt: 'asc' },
        take: MAX_CIRCLES_SHOWN,
        select: { ownerId: true },
      }),
    ]);
    const memberOf = [];
    for (const j of joined) memberOf.push(await this.circle(me, j.ownerId));
    return {
      circle,
      invited: invited.map((i) => ({ inviteId: i.id, person: lite(i.member), sentAt: i.createdAt.toISOString() })),
      incoming: incoming.map((i) => ({ inviteId: i.id, person: lite(i.owner), sentAt: i.createdAt.toISOString() })),
      memberOf,
    };
  }

  // ---------------------------------------------------------------- invites

  // An invite into my circle. Again after a decline is fine: the daily limit stops a flood.
  async invite(me: string, userId: string) {
    const { name, username } = await this.adult(me);
    if (userId === me || !isUuid(userId)) throw personNotFound();
    const other = await this.prisma.user.findFirst({ where: { ...reachable(me), id: userId, dateOfBirth: { lte: adultBornBy() } }, select: { id: true } });
    if (!other) throw personNotFound();
    const existing = await this.prisma.circleMember.findUnique({ where: { ownerId_memberId: { ownerId: me, memberId: userId } } });
    if (existing?.status === 'ACCEPTED') throw conflict('ALREADY_IN_CIRCLE', 'They are in your circle already.');
    if (existing) return { status: 'PENDING' as const, inviteId: existing.id };
    const sent = await this.prisma.circleMember.count({ where: { ownerId: me, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (sent >= MAX_CIRCLE_INVITES_PER_DAY) throw tooMany('TOO_MANY_INVITES', 'You sent many invites today. Try again tomorrow.');
    let id: string;
    try {
      id = (await this.prisma.circleMember.create({ data: { ownerId: me, memberId: userId }, select: { id: true } })).id;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      id = (await this.prisma.circleMember.findUniqueOrThrow({ where: { ownerId_memberId: { ownerId: me, memberId: userId } } })).id;
      return { status: 'PENDING' as const, inviteId: id };
    }
    const avatar = await this.prisma.user.findUnique({ where: { id: me }, select: { avatarUrl: true } });
    const who = name ?? 'A friend';
    await this.notifications.dispatch([
      {
        userId,
        type: 'CIRCLE_INVITE',
        title: `${who} wants you in their circle`,
        body: 'On days everyone checks in, your homie streak grows. Tap to answer.',
        image: avatar?.avatarUrl,
        data: { inviteId: id, userId: me },
        email: {
          look: 'friends',
          from: 'Homies',
          title: `${who} wants you in their circle`,
          text: `${who}${username ? ` (@${username})` : ''} invited you to their circle of homies on CALFIT. On days everyone in the circle checks in at the gym, the homie streak goes up by one.`,
          note: 'Open the CALFIT app to say yes.',
        },
      },
    ]);
    return { status: 'PENDING' as const, inviteId: id };
  }

  async answer(me: string, inviteId: string, accept: boolean) {
    const { name } = await this.adult(me);
    const row = isUuid(inviteId)
      ? await this.prisma.circleMember.findFirst({ where: { id: inviteId, memberId: me, status: 'PENDING', owner: reachable(me) }, select: { id: true, ownerId: true } })
      : null;
    if (!row) throw inviteNotFound();
    if (!accept) {
      await this.prisma.circleMember.deleteMany({ where: { id: row.id, status: 'PENDING' } });
      return { status: 'DECLINED' as const, inviteId: row.id, circle: null };
    }
    const done = await this.prisma.circleMember.updateMany({ where: { id: row.id, status: 'PENDING' }, data: { status: 'ACCEPTED', joinedAt: new Date() } });
    if (done.count === 0) throw inviteNotFound();
    await this.tell([row.ownerId], me, row.ownerId, `${name ?? 'Your friend'} joined your circle`, 'On days everyone checks in, your homie streak grows.', 'joined');
    await this.chats.note(row.ownerId, `${firstName(name)} joined`);
    return { status: 'ACCEPTED' as const, inviteId: row.id, circle: await this.circle(me, row.ownerId) };
  }

  async cancelInvite(me: string, inviteId: string): Promise<void> {
    if (!isUuid(inviteId)) return;
    await this.prisma.circleMember.deleteMany({ where: { id: inviteId, ownerId: me, status: 'PENDING' } });
  }

  // ---------------------------------------------------------------- leaving

  // The owner takes a homie out. When they had not checked in today, today still can complete, without +1.
  async remove(me: string, userId: string): Promise<void> {
    if (!isUuid(userId)) throw notInCircle();
    const row = await this.prisma.circleMember.findUnique({ where: { ownerId_memberId: { ownerId: me, memberId: userId } } });
    if (!row) throw notInCircle();
    await this.drop(row.id, me, userId, row.status === 'ACCEPTED');
    if (row.status === 'ACCEPTED') await this.chats.note(me, `${await this.nameOf(me)} removed ${await this.nameOf(userId)}`);
  }

  // A homie leaves someone's circle, or turns down an invite they already said yes to.
  async leave(me: string, ownerId: string): Promise<void> {
    if (!isUuid(ownerId)) throw notInCircle();
    const row = await this.prisma.circleMember.findUnique({ where: { ownerId_memberId: { ownerId, memberId: me } } });
    if (!row) throw notInCircle();
    await this.drop(row.id, ownerId, me, row.status === 'ACCEPTED');
    if (row.status === 'ACCEPTED') await this.chats.note(ownerId, `${await this.nameOf(me)} left`);
  }

  // Ends everything between two people, for a block.
  async endBetween(a: string, b: string): Promise<void> {
    for (const [owner, member] of [[a, b], [b, a]] as const) {
      const row = await this.prisma.circleMember.findUnique({ where: { ownerId_memberId: { ownerId: owner, memberId: member } } });
      if (row) await this.drop(row.id, owner, member, row.status === 'ACCEPTED');
    }
  }

  // ---------------------------------------------------------------- pokes

  // "Your circle is waiting": once a day, to a homie who has not checked in today. Homies of one circle can poke each other.
  async poke(me: string, userId: string) {
    const { name } = await this.adult(me);
    if (userId === me || !isUuid(userId)) throw notInCircle();
    if (!(await this.shareCircle(me, userId))) throw notInCircle();
    const today = istDateString();
    if ((await this.checkedIn([userId], today)).has(userId)) throw conflict('ALREADY_IN', 'They checked in today already.');
    try {
      await this.prisma.circlePoke.create({ data: { fromId: me, toId: userId, day: fromDateOnly(today) } });
    } catch (error) {
      if (isUniqueViolation(error)) return { poked: true, again: true };
      throw error;
    }
    const avatar = await this.prisma.user.findUnique({ where: { id: me }, select: { avatarUrl: true } });
    await this.notifications.dispatch([
      { userId, type: 'CIRCLE_POKE', title: `${firstName(name)} poked you`, body: 'Your circle is waiting. Check in today to keep the homie streak.', image: avatar?.avatarUrl, data: { userId: me, kind: 'poke' }, tag: `poke-${me}` },
    ]);
    return { poked: true, again: false };
  }

  // ---------------------------------------------------------------- check-ins

  // After a check-in has committed: each circle the person is in may now be complete. Never throws.
  async onCheckIn(userId: string): Promise<void> {
    try {
      const owners = await this.prisma.circleMember.findMany({ where: { memberId: userId, status: 'ACCEPTED' }, select: { ownerId: true } });
      for (const owner of [userId, ...owners.map((o) => o.ownerId)]) await this.settle(owner, istDateString());
    } catch (error) {
      this.logger.warn(`Circles were not updated: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }

  // ---------------------------------------------------------------- internals

  private async adult(me: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: me, status: 'ACTIVE', profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } },
      select: { name: true, username: true },
    });
    if (!user) throw adultsOnly();
    return user;
  }

  private async nameOf(id: string): Promise<string> {
    return firstName((await this.prisma.user.findUnique({ where: { id }, select: { name: true } }))?.name ?? null);
  }

  // The owner and the accepted homies, active accounts only.
  private async members(ownerId: string): Promise<string[]> {
    const rows = await this.prisma.circleMember.findMany({
      where: { ownerId, status: 'ACCEPTED', member: { status: 'ACTIVE' } },
      orderBy: { joinedAt: 'asc' },
      select: { memberId: true },
    });
    return [ownerId, ...rows.map((r) => r.memberId)];
  }

  // True when one of them is in the other's circle, or both are in the same one.
  private async shareCircle(a: string, b: string): Promise<boolean> {
    const rows = await this.prisma.circleMember.findMany({ where: { memberId: a, status: 'ACCEPTED' }, select: { ownerId: true } });
    const circles = [a, ...rows.map((r) => r.ownerId)];
    if (circles.includes(b)) return true;
    return (await this.prisma.circleMember.count({ where: { ownerId: { in: circles }, memberId: b, status: 'ACCEPTED' } })) > 0;
  }

  private async drop(rowId: string, ownerId: string, memberId: string, accepted: boolean): Promise<void> {
    await this.prisma.circleMember.deleteMany({ where: { id: rowId } });
    if (!accepted) return;
    const today = istDateString();
    if (!(await this.checkedIn([memberId], today)).has(memberId)) {
      await this.prisma.homieStreak.upsert({ where: { ownerId }, create: { ownerId, holdDate: fromDateOnly(today) }, update: { holdDate: fromDateOnly(today) } });
    }
    await this.settle(ownerId, today);
  }

  // Counts today for the circle when everyone is in. Of two check-ins at once, only one moves it on.
  private async settle(ownerId: string, today: string): Promise<void> {
    const ids = await this.members(ownerId);
    if (ids.length < 2) return;
    const done = await this.checkedIn(ids, today);
    if (!ids.every((id) => done.has(id))) return;
    const stored = await this.prisma.homieStreak.findUnique({ where: { ownerId } });
    const before = stateOf(stored ?? EMPTY(ownerId));
    const after = completeDay(before, today, await this.excused(ids, before.last ?? today, today));
    if (after === before) return;
    const data = { current: after.current, longest: after.longest, lastDate: fromDateOnly(today) };
    let moved = 0;
    if (stored) {
      moved = (await this.prisma.homieStreak.updateMany({ where: { ownerId, lastDate: stored.lastDate }, data })).count;
    } else {
      try {
        await this.prisma.homieStreak.create({ data: { ownerId, ...data } });
        moved = 1;
      } catch (error) {
        if (!isUniqueViolation(error)) throw error; // the other check-in made it first
      }
    }
    if (moved !== 1) return;
    const owner = await this.prisma.user.findUnique({ where: { id: ownerId }, select: { name: true } });
    const n = after.current;
    await this.tell(ids, null, ownerId, 'Circle complete', n > 0 ? `Everyone checked in. ${n} ${n === 1 ? 'day' : 'days'} homie streak${ids.length > 2 ? ` in ${firstName(owner?.name ?? null)}'s circle` : ''}.` : 'Everyone checked in today.', 'complete', today);
  }

  // Days strictly between `after` and `before` when any member had all their gyms closed.
  private async excused(userIds: string[], after: string, before: string): Promise<IsExcused> {
    if (addDays(after, 1) >= before) return () => false;
    const from = after < addDays(before, -CIRCLE_LOOKBACK_DAYS) ? addDays(before, -CIRCLE_LOOKBACK_DAYS) : after;
    const memberships = await this.prisma.gymMember.findMany({
      where: { userId: { in: userIds }, role: 'MEMBER', status: 'ACTIVE' },
      select: { userId: true, gymId: true, joinedAt: true },
    });
    const holidays = await this.prisma.gymHoliday.findMany({
      where: { gymId: { in: [...new Set(memberships.map((m) => m.gymId))] }, date: { gt: fromDateOnly(from), lt: fromDateOnly(before) } },
      select: { gymId: true, date: true },
    });
    const days = holidays.map((h) => ({ gymId: h.gymId, date: toDateOnly(h.date) }));
    return anyExcused(userIds.map((id) => holidayRule(
      memberships.filter((m) => m.userId === id).map((m) => ({ gymId: m.gymId, joinedOn: m.joinedAt ? istDateString(m.joinedAt) : null })),
      days,
    )));
  }

  private async checkedIn(userIds: string[], day: string): Promise<Set<string>> {
    return new Set((await this.times(userIds, day)).keys());
  }

  // The first check-in of each person on that day.
  private async times(userIds: string[], day: string): Promise<Map<string, Date>> {
    const rows = await this.prisma.checkIn.findMany({
      where: { userId: { in: userIds }, checkInDate: fromDateOnly(day), voidedAt: null },
      orderBy: { checkedInAt: 'asc' },
      select: { userId: true, checkedInAt: true },
    });
    const first = new Map<string, Date>();
    for (const r of rows) if (!first.has(r.userId)) first.set(r.userId, r.checkedInAt);
    return first;
  }

  // One circle as `me` sees it.
  private async circle(me: string, ownerId: string): Promise<CircleView> {
    const today = istDateString();
    const ids = await this.members(ownerId);
    const [people, times, row, poked] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: ids } }, select: PERSON }),
      this.times(ids, today),
      this.prisma.homieStreak.findUnique({ where: { ownerId } }),
      this.prisma.circlePoke.findMany({ where: { fromId: me, toId: { in: ids }, day: fromDateOnly(today) }, select: { toId: true } }),
    ]);
    const byId = new Map(people.map((p) => [p.id, p]));
    const pokedIds = new Set(poked.map((p) => p.toId));
    const state = stateOf(row ?? EMPTY(ownerId));
    const view = ids.length < 2 && state.last === null
      ? { status: 'NONE' as const, current: 0 }
      : viewHomie(state, today, await this.excused(ids, state.last ?? today, today));
    const ring = ringOrder(ids.flatMap((id) => {
      const p = byId.get(id);
      return p ? [{ person: lite(p), isMe: id === me, isOwner: id === ownerId, checkedInAt: times.get(id) ?? null, pokedByMe: pokedIds.has(id) }] : [];
    }));
    const done = ring.filter((p) => p.checkedInAt).length;
    return {
      owner: lite(byId.get(ownerId) ?? { id: ownerId, name: null, username: null, avatarUrl: null }),
      streak: { current: view.current, longest: state.longest, status: view.status },
      people: ring.map((p) => ({ ...p, inToday: !!p.checkedInAt, checkedInAt: p.checkedInAt?.toISOString() ?? null })),
      done,
      total: ring.length,
      complete: ring.length > 1 && done === ring.length,
    };
  }

  // Each kind of message once a day per circle and person.
  private async tell(to: string[], from: string | null, ownerId: string, title: string, body: string, kind: string, today?: string): Promise<void> {
    const items: NotificationInput[] = [];
    const avatar = from ? (await this.prisma.user.findUnique({ where: { id: from }, select: { avatarUrl: true } }))?.avatarUrl : undefined;
    for (const userId of to) {
      if (today) {
        const told = await this.prisma.notification.count({
          where: { userId, type: 'CIRCLE_UPDATE', createdAt: { gte: istDayStart(today) }, AND: [{ data: { path: ['ownerId'], equals: ownerId } }, { data: { path: ['kind'], equals: kind } }] },
        });
        if (told > 0) continue;
      }
      items.push({ userId, type: 'CIRCLE_UPDATE', title, body, image: avatar, data: { ownerId, kind, ...(from ? { userId: from } : {}) }, tag: `circle-${ownerId}` });
    }
    await this.notifications.dispatch(items);
  }
}
