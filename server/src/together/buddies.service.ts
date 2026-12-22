import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { istDayStart } from '../common/ist-boundaries.js';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import { pausedRule } from '../check-ins/streak-pause.js';
import type { IsExcused } from '../check-ins/streak-engine.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { NotificationInput } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly, personNotFound } from '../social/social-errors.js';
import { adultBornBy, friendOf, reachable } from '../social/visibility.js';
import { addSharedDay, pairOf, viewBuddy } from './buddy-rules.js';
import type { BuddyState, BuddyStatus } from './buddy-rules.js';
import { buddyNotFound, friendsOnly, inviteNotFound } from './together-errors.js';
import { CODE_TTL_HOURS, INVITE_TTL_DAYS, MAX_BUDDIES, MAX_INVITES_PER_DAY } from './together.constants.js';

export const PERSON = { id: true, name: true, username: true, avatarUrl: true } as const;
export interface PersonLite {
  userId: string;
  name: string | null;
  username: string | null;
  avatarUrl: string | null;
}
export const lite = (u: { id: string; name: string | null; username: string | null; avatarUrl: string | null }): PersonLite => ({
  userId: u.id,
  name: u.name,
  username: u.username,
  avatarUrl: u.avatarUrl,
});

export interface BuddyView {
  buddyId: string;
  partner: PersonLite;
  status: BuddyStatus;
  current: number;
  longest: number;
  endsToday: boolean; // without a check-in by both today, it ends
  meToday: boolean;
  partnerToday: boolean;
  since: string;
}

interface InviteView {
  inviteId: string;
  person: PersonLite;
  expiresAt: string;
}

type PairRow = {
  id: string;
  userAId: string;
  userBId: string;
  current: number;
  longest: number;
  startDate: Date | null;
  lastDate: Date | null;
  createdAt: Date;
};

const stateOf = (row: PairRow): BuddyState => ({
  current: row.current,
  longest: row.longest,
  start: row.startDate ? toDateOnly(row.startDate) : null,
  last: row.lastDate ? toDateOnly(row.lastDate) : null,
});
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'Your friend';

// Streaks kept by two people: a day counts when both check in. Pairs are made with a 6-digit code shared in person,
// or by inviting a friend (people who follow each other). Only adults, as with everything social, and never across
// a block.
@Injectable()
export class BuddiesService {
  private readonly logger = new Logger(BuddiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------- reading

  async list(me: string) {
    const now = new Date();
    const [rows, incoming, outgoing, code] = await Promise.all([
      this.activePairs(me),
      this.prisma.buddyInvite.findMany({
        where: { toId: me, status: 'PENDING', expiresAt: { gt: now }, from: reachable(me) },
        orderBy: { createdAt: 'desc' },
        select: { id: true, expiresAt: true, from: { select: PERSON } },
      }),
      this.prisma.buddyInvite.findMany({
        where: { fromId: me, toId: { not: null }, status: 'PENDING', expiresAt: { gt: now }, to: reachable(me) },
        orderBy: { createdAt: 'desc' },
        select: { id: true, expiresAt: true, to: { select: PERSON } },
      }),
      this.openCode(me, now),
    ]);
    const items = (await this.views(me, rows)).sort((a, b) => b.current - a.current || b.longest - a.longest);
    const invite = (id: string, person: Parameters<typeof lite>[0], expiresAt: Date): InviteView => ({ inviteId: id, person: lite(person), expiresAt: expiresAt.toISOString() });
    return {
      items,
      incoming: incoming.map((i) => invite(i.id, i.from, i.expiresAt)),
      outgoing: outgoing.flatMap((i) => (i.to ? [invite(i.id, i.to, i.expiresAt)] : [])),
      code,
    };
  }

  // ---------------------------------------------------------------- pairing

  // A new 6-digit code; an earlier open one stops working.
  async newCode(me: string) {
    await this.adult(me);
    await this.prisma.buddyInvite.updateMany({ where: { fromId: me, toId: null, status: 'PENDING' }, data: { status: 'CANCELLED', code: null } });
    const expiresAt = new Date(Date.now() + CODE_TTL_HOURS * 3_600_000);
    for (let attempt = 0; ; attempt += 1) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      try {
        await this.prisma.buddyInvite.create({ data: { fromId: me, code, expiresAt } });
        return { code, expiresAt: expiresAt.toISOString() };
      } catch (error) {
        if (!isUniqueViolation(error) || attempt >= 5) throw error;
      }
    }
  }

  async join(me: string, code: string): Promise<BuddyView> {
    const { name } = await this.adult(me);
    const invite = await this.prisma.buddyInvite.findFirst({
      where: { code, status: 'PENDING', toId: null, expiresAt: { gt: new Date() } },
      select: { id: true, fromId: true },
    });
    if (!invite) throw inviteNotFound();
    if (invite.fromId === me) throw conflict('OWN_CODE', 'This is your own code. Ask your friend to enter it in their app.');
    if ((await this.prisma.user.count({ where: { ...reachable(me), id: invite.fromId } })) === 0) throw inviteNotFound();
    const taken = await this.prisma.buddyInvite.updateMany({
      where: { id: invite.id, status: 'PENDING' },
      data: { status: 'ACCEPTED', code: null, toId: me, answeredAt: new Date() },
    });
    if (taken.count === 0) throw inviteNotFound();
    const pair = await this.start(me, invite.fromId);
    await this.tell(invite.fromId, me, pair.id, `${name ?? 'Your friend'} joined your streak together`, 'Check in on the same days to grow it.', { kind: 'joined' });
    return this.view(me, pair.id);
  }

  // An invite to a friend. When they already asked me, this says yes to theirs.
  async invite(me: string, userId: string) {
    const { name, username } = await this.adult(me);
    if (userId === me || !isUuid(userId)) throw personNotFound();
    const other = await this.prisma.user.findFirst({ where: { ...reachable(me), id: userId, dateOfBirth: { lte: adultBornBy() } }, select: { id: true } });
    if (!other) throw personNotFound();
    if ((await this.prisma.user.count({ where: { id: userId, ...friendOf(me) } })) === 0) throw friendsOnly();
    if (await this.activePair(me, userId)) throw conflict('ALREADY_TOGETHER', 'You already keep a streak together.');
    const now = new Date();
    const theirs = await this.prisma.buddyInvite.findFirst({ where: { fromId: userId, toId: me, status: 'PENDING', expiresAt: { gt: now } }, select: { id: true } });
    if (theirs) return this.answer(me, theirs.id, true);
    const mine = await this.prisma.buddyInvite.findFirst({ where: { fromId: me, toId: userId, status: 'PENDING', expiresAt: { gt: now } }, select: { id: true } });
    if (mine) return { status: 'PENDING' as const, inviteId: mine.id, buddy: null };
    const today = await this.prisma.buddyInvite.count({ where: { fromId: me, toId: { not: null }, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (today >= MAX_INVITES_PER_DAY) throw tooMany('TOO_MANY_INVITES', 'You sent many invites today. Try again tomorrow.');
    const created = await this.prisma.buddyInvite.create({
      data: { fromId: me, toId: userId, expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000) },
      select: { id: true },
    });
    const avatar = await this.prisma.user.findUnique({ where: { id: me }, select: { avatarUrl: true } });
    const who = name ?? 'A friend';
    await this.notifications.dispatch([
      {
        userId,
        type: 'BUDDY_INVITE',
        title: `${who} wants to keep a streak with you`,
        body: 'Check in on the same days and it grows together. Tap to answer.',
        image: avatar?.avatarUrl,
        data: { inviteId: created.id, userId: me },
        email: {
          look: 'friends',
          from: 'Streak together',
          title: `${who} wants to keep a streak with you`,
          text: `${who}${username ? ` (@${username})` : ''} invited you to a streak together on CALFIT. Every day you both check in, it grows by one.`,
          note: `Open the CALFIT app to say yes. The invite lasts ${INVITE_TTL_DAYS} days.`,
        },
      },
    ]);
    return { status: 'PENDING' as const, inviteId: created.id, buddy: null };
  }

  async answer(me: string, inviteId: string, accept: boolean) {
    const { name } = await this.adult(me);
    const invite = isUuid(inviteId)
      ? await this.prisma.buddyInvite.findFirst({
          where: { id: inviteId, toId: me, status: 'PENDING', expiresAt: { gt: new Date() }, from: reachable(me) },
          select: { id: true, fromId: true },
        })
      : null;
    if (!invite) throw inviteNotFound();
    const status = accept ? 'ACCEPTED' : 'DECLINED';
    const done = await this.prisma.buddyInvite.updateMany({ where: { id: invite.id, status: 'PENDING' }, data: { status, answeredAt: new Date() } });
    if (done.count === 0) throw inviteNotFound();
    if (!accept) return { status, inviteId: invite.id, buddy: null };
    const pair = await this.start(me, invite.fromId);
    await this.tell(invite.fromId, me, pair.id, `${name ?? 'Your friend'} said yes to a streak together`, 'Check in on the same days to grow it.', { kind: 'joined' });
    return { status, inviteId: invite.id, buddy: await this.view(me, pair.id) };
  }

  async cancelInvite(me: string, inviteId: string): Promise<void> {
    if (!isUuid(inviteId)) return;
    await this.prisma.buddyInvite.updateMany({ where: { id: inviteId, fromId: me, status: 'PENDING' }, data: { status: 'CANCELLED', code: null } });
  }

  async end(me: string, buddyId: string): Promise<void> {
    const ended = isUuid(buddyId)
      ? await this.prisma.buddyStreak.updateMany({
          where: { id: buddyId, status: 'ACTIVE', OR: [{ userAId: me }, { userBId: me }] },
          data: { status: 'ENDED', endedAt: new Date() },
        })
      : { count: 0 };
    if (ended.count === 0) throw buddyNotFound();
  }

  // Ends everything between two people, for a block.
  async endBetween(a: string, b: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.buddyStreak.updateMany({ where: { ...pairOf(a, b), status: 'ACTIVE' }, data: { status: 'ENDED', endedAt: new Date() } }),
      this.prisma.buddyInvite.updateMany({
        where: { status: 'PENDING', OR: [{ fromId: a, toId: b }, { fromId: b, toId: a }] },
        data: { status: 'CANCELLED', code: null },
      }),
    ]);
  }

  // ---------------------------------------------------------------- check-ins

  // After a check-in has committed. A pair grows when the partner checked in today too; otherwise the partner hears
  // that it is their turn. Nothing here throws: a check-in never fails because of this.
  async onCheckIn(userId: string): Promise<void> {
    try {
      const today = istDateString();
      const rows = await this.activePairs(userId);
      if (rows.length === 0) return;
      const partners = rows.map((r) => (r.userAId === userId ? r.userBId : r.userAId));
      const done = await this.checkedIn([...partners, userId], today);
      if (!done.has(userId)) return; // voided meanwhile
      const me = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const who = firstName(me?.name ?? null);
      for (const row of rows) {
        const partner = row.userAId === userId ? row.userBId : row.userAId;
        if (done.has(partner)) {
          const grown = await this.advance(row, today);
          if (grown) await this.tell(partner, userId, row.id, `${grown.current} ${grown.current === 1 ? 'day' : 'days'} together with ${who}`, 'You both checked in today. Keep it going tomorrow!', { kind: 'grew' }, today);
        } else {
          const view = viewBuddy(stateOf(row), today, await this.excusedFor(row, today));
          const next = view.status === 'ALIVE' ? view.current + 1 : 1;
          await this.tell(partner, userId, row.id, `${who} checked in. Your turn!`, next === 1 ? 'Check in today to start your streak together.' : `Check in today to make it ${next} days together.`, { kind: 'turn' }, today);
        }
      }
    } catch (error) {
      this.logger.warn(`Streaks together were not updated: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }

  // ---------------------------------------------------------------- shared with the evening job

  activePairs(userId: string) {
    return this.prisma.buddyStreak.findMany({
      where: { status: 'ACTIVE', OR: [{ userAId: userId }, { userBId: userId }], userA: { status: 'ACTIVE' }, userB: { status: 'ACTIVE' } },
      orderBy: { createdAt: 'asc' },
    });
  }

  // Days either person paused are skipped.
  async excusedFor(row: Pick<PairRow, 'userAId' | 'userBId' | 'lastDate'>, today: string): Promise<IsExcused> {
    const from = row.lastDate ? toDateOnly(row.lastDate) : today;
    const rows = await this.prisma.streakPause.findMany({
      where: { userId: { in: [row.userAId, row.userBId] }, endDate: { gte: fromDateOnly(from) } },
      select: { startDate: true, endDate: true },
    });
    return pausedRule(rows.map((r) => ({ start: toDateOnly(r.startDate), end: toDateOnly(r.endDate) })));
  }

  async checkedIn(userIds: string[], day: string): Promise<Set<string>> {
    const rows = await this.prisma.checkIn.findMany({
      where: { userId: { in: userIds }, checkInDate: fromDateOnly(day), voidedAt: null },
      select: { userId: true },
    });
    return new Set(rows.map((r) => r.userId));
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

  private async openCode(me: string, now: Date) {
    const row = await this.prisma.buddyInvite.findFirst({
      where: { fromId: me, toId: null, status: 'PENDING', expiresAt: { gt: now }, code: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { code: true, expiresAt: true },
    });
    return row ? { code: row.code!, expiresAt: row.expiresAt.toISOString() } : null;
  }

  private activePair(a: string, b: string) {
    return this.prisma.buddyStreak.findFirst({ where: { ...pairOf(a, b), status: 'ACTIVE' }, select: { id: true } });
  }

  // Starts (or starts again) the pair. Today counts at once when both checked in already.
  private async start(me: string, other: string): Promise<PairRow> {
    const existing = await this.prisma.buddyStreak.findUnique({ where: { userAId_userBId: pairOf(me, other) } });
    if (existing?.status !== 'ACTIVE') {
      for (const id of [me, other]) {
        const count = await this.prisma.buddyStreak.count({ where: { status: 'ACTIVE', OR: [{ userAId: id }, { userBId: id }] } });
        if (count >= MAX_BUDDIES) {
          throw tooMany('TOO_MANY_BUDDIES', id === me ? `You can keep up to ${MAX_BUDDIES} streaks together.` : `Your friend already keeps ${MAX_BUDDIES} streaks together.`);
        }
      }
    }
    const fresh = { status: 'ACTIVE' as const, current: 0, startDate: null, lastDate: null, endedAt: null, createdAt: new Date() };
    let row: PairRow;
    try {
      row = existing?.status === 'ACTIVE'
        ? existing
        : await this.prisma.buddyStreak.upsert({ where: { userAId_userBId: pairOf(me, other) }, create: { ...pairOf(me, other) }, update: fresh });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      row = (await this.prisma.buddyStreak.findUnique({ where: { userAId_userBId: pairOf(me, other) } }))!; // both said yes at once
    }
    const today = istDateString();
    const done = await this.checkedIn([me, other], today);
    if (done.size === 2) await this.advance(row, today);
    return row;
  }

  // Counts today for the pair. Of two check-ins at the same moment, only one moves it on.
  private async advance(row: PairRow, today: string): Promise<BuddyState | null> {
    const current = (await this.prisma.buddyStreak.findUnique({ where: { id: row.id } })) ?? row;
    const before = stateOf(current);
    const after = addSharedDay(before, today, await this.excusedFor(current, today));
    if (after === before) return null;
    const moved = await this.prisma.buddyStreak.updateMany({
      where: { id: row.id, status: 'ACTIVE', lastDate: current.lastDate },
      data: { current: after.current, longest: after.longest, startDate: fromDateOnly(after.start!), lastDate: fromDateOnly(after.last!) },
    });
    return moved.count === 1 ? after : null;
  }

  private async views(me: string, rows: PairRow[]): Promise<BuddyView[]> {
    if (rows.length === 0) return [];
    const today = istDateString();
    const partnerIds = rows.map((r) => (r.userAId === me ? r.userBId : r.userAId));
    const [people, done] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: partnerIds } }, select: PERSON }),
      this.checkedIn([...partnerIds, me], today),
    ]);
    const byId = new Map(people.map((p) => [p.id, p]));
    const views: BuddyView[] = [];
    for (const row of rows) {
      const partner = byId.get(row.userAId === me ? row.userBId : row.userAId);
      if (!partner) continue;
      const view = viewBuddy(stateOf(row), today, await this.excusedFor(row, today));
      views.push({
        buddyId: row.id,
        partner: lite(partner),
        status: view.status,
        current: view.current,
        longest: row.longest,
        endsToday: view.endsToday,
        meToday: done.has(me),
        partnerToday: done.has(partner.id),
        since: row.createdAt.toISOString(),
      });
    }
    return views;
  }

  private async view(me: string, buddyId: string): Promise<BuddyView> {
    const row = await this.prisma.buddyStreak.findFirst({ where: { id: buddyId, status: 'ACTIVE' } });
    const [view] = row ? await this.views(me, [row]) : [];
    if (!view) throw buddyNotFound();
    return view;
  }

  // Each kind of message ("your turn", "grew") once a day per pair and person.
  private async tell(to: string, from: string, buddyId: string, title: string, body: string, data: { kind: string }, today?: string): Promise<void> {
    if (today) {
      const told = await this.prisma.notification.count({
        where: {
          userId: to,
          type: 'BUDDY_UPDATE',
          createdAt: { gte: istDayStart(today) },
          AND: [{ data: { path: ['buddyId'], equals: buddyId } }, { data: { path: ['kind'], equals: data.kind } }],
        },
      });
      if (told > 0) return;
    }
    const who = await this.prisma.user.findUnique({ where: { id: from }, select: { avatarUrl: true } });
    const item: NotificationInput = { userId: to, type: 'BUDDY_UPDATE', title, body, image: who?.avatarUrl, data: { ...data, buddyId, userId: from }, tag: `buddy-${buddyId}` };
    await this.notifications.dispatch([item]);
  }
}
