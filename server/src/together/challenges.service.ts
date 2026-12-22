import { Injectable } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { daysBetween } from '../common/ist-boundaries.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import { formatReminderDate } from '../fee-reminders/reminder-send.service.js';
import type { ChallengeKind, Prisma } from '../generated/prisma/client.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { NotificationInput } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly, personNotFound } from '../social/social-errors.js';
import { adultBornBy, friendOf, reachable } from '../social/visibility.js';
import { exerciseName } from '../workouts/workouts.constants.js';
import { PERSON, lite, type PersonLite } from './buddies.service.js';
import { pairOf } from './buddy-rules.js';
import { challengeNotFound, friendsOnly } from './together-errors.js';
import { CHALLENGE_ANSWER_DAYS, MAX_OPEN_CHALLENGES, RECENT_CHALLENGE_DAYS } from './together.constants.js';
import type { ChallengeDto } from './together.schemas.js';

interface Score {
  value: number; // for comparing: check-in days, or weight × 1000 + reps
  text: string;
}

type Row = Prisma.ChallengeGetPayload<{ include: { creator: { select: typeof PERSON }; opponent: { select: typeof PERSON } } }>;

export interface ChallengeView {
  challengeId: string;
  kind: ChallengeKind;
  exercise: string | null;
  title: string; // "Most check-ins" or "Best bench press"
  days: number;
  status: Row['status'];
  mine: boolean; // I made it
  opponent: PersonLite; // the other person
  startDate: string | null;
  endDate: string | null;
  daysLeft: number | null; // while running, today included
  answerBy: string | null; // while waiting for an answer
  me: Score | null;
  them: Score | null;
  result: 'WON' | 'LOST' | 'DRAW' | null; // once it ended
}

const INCLUDE = { creator: { select: PERSON }, opponent: { select: PERSON } } as const;
const titleOf = (kind: ChallengeKind, exercise: string | null) => (kind === 'CHECK_INS' ? 'Most check-ins' : `Best ${exerciseName(exercise ?? '').toLowerCase()}`);
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'Your friend';

// One person against another for 3, 7 or 14 days: most check-in days, or the best set of one exercise (heaviest, then
// most reps; lifts the gym did not reject). Between friends (people who follow each other) or partners in a streak.
@Injectable()
export class ChallengesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(me: string) {
    const since = new Date(Date.now() - RECENT_CHALLENGE_DAYS * 86_400_000);
    const rows = await this.prisma.challenge.findMany({
      where: {
        OR: [{ creatorId: me }, { opponentId: me }],
        AND: [{ OR: [{ status: { in: ['PENDING', 'ACTIVE'] } }, { status: 'DONE', finishedAt: { gte: since } }] }],
        creator: { status: 'ACTIVE' },
        opponent: { status: 'ACTIVE' },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: INCLUDE,
    });
    const today = istDateString();
    const lapse = addDays(today, -CHALLENGE_ANSWER_DAYS);
    const live = rows.filter((r) => r.status !== 'PENDING' || istDateString(r.createdAt) >= lapse);
    return { items: await Promise.all(live.map((r) => this.view(me, r, today))) };
  }

  async create(me: string, dto: ChallengeDto): Promise<ChallengeView> {
    const self = await this.prisma.user.findFirst({
      where: { id: me, status: 'ACTIVE', profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } },
      select: { name: true, avatarUrl: true },
    });
    if (!self) throw adultsOnly();
    const { userId } = dto;
    if (userId === me || !isUuid(userId)) throw personNotFound();
    if ((await this.prisma.user.count({ where: { ...reachable(me), id: userId, dateOfBirth: { lte: adultBornBy() } } })) === 0) throw personNotFound();
    const friends = await this.prisma.user.count({ where: { id: userId, ...friendOf(me) } });
    const partners = await this.prisma.buddyStreak.count({ where: { ...pairOf(me, userId), status: 'ACTIVE' } });
    if (friends === 0 && partners === 0) throw friendsOnly();
    const open = { status: { in: ['PENDING' as const, 'ACTIVE' as const] } };
    if ((await this.prisma.challenge.count({ where: { ...open, OR: [{ creatorId: me }, { opponentId: me }] } })) >= MAX_OPEN_CHALLENGES) {
      throw tooMany('TOO_MANY_CHALLENGES', `You can have ${MAX_OPEN_CHALLENGES} challenges open at once. Finish one first.`);
    }
    const exercise = dto.kind === 'LIFT' ? dto.exercise! : null;
    const same = await this.prisma.challenge.count({
      where: { ...open, kind: dto.kind, exercise, OR: [{ creatorId: me, opponentId: userId }, { creatorId: userId, opponentId: me }] },
    });
    if (same > 0) throw conflict('CHALLENGE_EXISTS', 'You already have this challenge with them.');
    const row = await this.prisma.challenge.create({ data: { creatorId: me, opponentId: userId, kind: dto.kind, exercise, days: dto.days }, include: INCLUDE });
    const who = self.name ?? 'A friend';
    const what = `${titleOf(dto.kind, exercise)} in ${dto.days} days`;
    await this.notifications.dispatch([
      {
        userId,
        type: 'CHALLENGE_INVITE',
        title: `${who} challenged you`,
        body: `${what}. Tap to answer.`,
        image: self.avatarUrl,
        data: { challengeId: row.id, userId: me },
        email: {
          look: 'welcome',
          from: 'New challenge',
          title: `${who} challenged you`,
          rows: [
            ['Challenge', titleOf(dto.kind, exercise)],
            ['Length', `${dto.days} days from when you accept`],
          ],
          note: `Open the CALFIT app to accept or decline within ${CHALLENGE_ANSWER_DAYS} days.`,
        },
      },
    ]);
    return this.view(me, row, istDateString());
  }

  async answer(me: string, challengeId: string, accept: boolean): Promise<ChallengeView> {
    const row = await this.find(me, challengeId, { opponentId: me, status: 'PENDING' });
    const today = istDateString();
    if (istDateString(row.createdAt) < addDays(today, -CHALLENGE_ANSWER_DAYS)) throw challengeNotFound();
    const data = accept
      ? { status: 'ACTIVE' as const, startDate: fromDateOnly(today), endDate: fromDateOnly(addDays(today, row.days - 1)), answeredAt: new Date() }
      : { status: 'DECLINED' as const, answeredAt: new Date() };
    const changed = await this.prisma.challenge.updateMany({ where: { id: row.id, status: 'PENDING' }, data });
    if (changed.count === 0) throw challengeNotFound();
    const who = row.opponent.name ?? 'Your friend';
    const ends = formatReminderDate(addDays(today, row.days - 1));
    await this.notifications.dispatch(
      [
        {
          userId: row.creatorId,
          type: 'CHALLENGE_UPDATE',
          title: accept ? `${who} accepted your challenge` : `${who} declined your challenge`,
          body: accept ? `${titleOf(row.kind, row.exercise)}. It ends on ${ends}. Game on!` : 'Maybe another time.',
          image: row.opponent.avatarUrl,
          data: { challengeId: row.id, userId: me },
        },
      ],
      { push: accept },
    );
    return this.view(me, { ...row, ...data }, today);
  }

  // Only before it starts, by the one who made it.
  async cancel(me: string, challengeId: string): Promise<void> {
    if (!isUuid(challengeId)) return;
    await this.prisma.challenge.updateMany({ where: { id: challengeId, creatorId: me, status: 'PENDING' }, data: { status: 'CANCELLED' } });
  }

  // Ends everything open between two people, for a block.
  async endBetween(a: string, b: string): Promise<void> {
    await this.prisma.challenge.updateMany({
      where: { status: { in: ['PENDING', 'ACTIVE'] }, OR: [{ creatorId: a, opponentId: b }, { creatorId: b, opponentId: a }] },
      data: { status: 'CANCELLED' },
    });
  }

  // Hourly: challenges whose last day has passed get their result, and unanswered ones lapse.
  async finishDue(now = new Date()): Promise<number> {
    const today = istDateString(now);
    await this.prisma.challenge.updateMany({
      where: { status: 'PENDING', createdAt: { lt: new Date(now.getTime() - CHALLENGE_ANSWER_DAYS * 86_400_000) } },
      data: { status: 'CANCELLED' },
    });
    const due = await this.prisma.challenge.findMany({ where: { status: 'ACTIVE', endDate: { lt: fromDateOnly(today) } }, take: 200, include: INCLUDE });
    let finished = 0;
    for (const row of due) {
      const [a, b] = await Promise.all([this.score(row, row.creatorId, today), this.score(row, row.opponentId, today)]);
      const winnerId = a.value === b.value ? null : a.value > b.value ? row.creatorId : row.opponentId;
      const done = await this.prisma.challenge.updateMany({
        where: { id: row.id, status: 'ACTIVE' },
        data: { status: 'DONE', winnerId, creatorScore: a.value, opponentScore: b.value, finishedAt: now },
      });
      if (done.count === 0) continue;
      finished += 1;
      const items: NotificationInput[] = [
        [row.creatorId, row.opponent, a, b],
        [row.opponentId, row.creator, b, a],
      ].map(([userId, other, mine, theirs]) => {
        const id = userId as string;
        const them = other as { name: string | null; avatarUrl: string | null };
        const name = firstName(them.name);
        const title = winnerId === null ? `Your challenge with ${name} is a draw` : winnerId === id ? `You won your challenge against ${name}!` : `${name} won your challenge`;
        return {
          userId: id,
          type: 'CHALLENGE_UPDATE' as const,
          title,
          body: `${titleOf(row.kind, row.exercise)}: you ${(mine as Score).text}, ${name} ${(theirs as Score).text}.`,
          image: them.avatarUrl,
          data: { challengeId: row.id },
        };
      });
      await this.notifications.dispatch(items);
    }
    return finished;
  }

  // ---------------------------------------------------------------- internals

  private async find(me: string, challengeId: string, where: Prisma.ChallengeWhereInput): Promise<Row> {
    const row = isUuid(challengeId)
      ? await this.prisma.challenge.findFirst({ where: { id: challengeId, ...where, creator: reachable(me), opponent: { status: 'ACTIVE' } }, include: INCLUDE })
      : null;
    if (!row) throw challengeNotFound();
    return row;
  }

  private async view(me: string, row: Row, today: string): Promise<ChallengeView> {
    const mine = row.creatorId === me;
    const started = row.status === 'ACTIVE' || row.status === 'DONE';
    const [myScore, theirScore] = started
      ? await Promise.all([this.score(row, me, today), this.score(row, mine ? row.opponentId : row.creatorId, today)])
      : [null, null];
    const end = row.endDate ? toDateOnly(row.endDate) : null;
    return {
      challengeId: row.id,
      kind: row.kind,
      exercise: row.exercise,
      title: titleOf(row.kind, row.exercise),
      days: row.days,
      status: row.status,
      mine,
      opponent: lite(mine ? row.opponent : row.creator),
      startDate: row.startDate ? toDateOnly(row.startDate) : null,
      endDate: end,
      daysLeft: row.status === 'ACTIVE' && end ? Math.max(0, daysBetween(today, end) + 1) : null,
      answerBy: row.status === 'PENDING' ? addDays(istDateString(row.createdAt), CHALLENGE_ANSWER_DAYS) : null,
      me: myScore,
      them: theirScore,
      result: row.status === 'DONE' ? (row.winnerId === null ? 'DRAW' : row.winnerId === me ? 'WON' : 'LOST') : null,
    };
  }

  // The score within the challenge's days, up to today.
  private async score(row: Pick<Row, 'kind' | 'exercise' | 'startDate' | 'endDate'>, userId: string, today: string): Promise<Score> {
    const start = row.startDate!;
    const end = row.endDate! < fromDateOnly(today) ? row.endDate! : fromDateOnly(today);
    if (row.kind === 'CHECK_INS') {
      const n = await this.prisma.checkIn.count({ where: { userId, voidedAt: null, checkInDate: { gte: start, lte: end } } });
      return { value: n, text: `${n} ${n === 1 ? 'check-in' : 'check-ins'}` };
    }
    const best = await this.prisma.lift.findFirst({
      where: { userId, exercise: row.exercise!, status: { not: 'REJECTED' }, performedOn: { gte: start, lte: end } },
      orderBy: [{ weightKg: 'desc' }, { reps: 'desc' }],
      select: { weightKg: true, reps: true },
    });
    if (!best) return { value: 0, text: 'no lift yet' };
    const kg = Number(best.weightKg);
    return { value: kg * 1000 + best.reps, text: `${kg} kg × ${best.reps}` };
  }
}
