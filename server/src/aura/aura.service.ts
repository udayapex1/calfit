import { Injectable } from '@nestjs/common';
import { StreakService } from '../check-ins/streak.service.js';
import { addDays } from '../common/date-only.js';
import { fromDateOnly, istDateString } from '../common/profile/age.js';
import { notInGym } from '../community/community-errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { followedBy, reachable } from '../social/visibility.js';
import { exerciseName } from '../workouts/workouts.constants.js';
import { className, dots, rank, weightClass } from './aura.js';
import type { Formula } from './aura.js';
import type { AuraSettingsChange, BoardQuery } from './aura.schemas.js';

const BOARD_SIZE = 100;
const POOL_MAX = 3000;
const SETTINGS = { cityBoard: true, strengthBoard: true, volumeBoard: true, bodyWeightKg: true, strengthFormula: true } as const;
type SettingsRow = { cityBoard: boolean; strengthBoard: boolean; volumeBoard: boolean; bodyWeightKg: Prisma.Decimal | null; strengthFormula: Formula | null };
const settingsView = (u: SettingsRow) => {
  const bodyWeightKg = u.bodyWeightKg === null ? null : Number(u.bodyWeightKg);
  const cls = weightClass(bodyWeightKg, u.strengthFormula);
  return { cityBoard: u.cityBoard, strengthBoard: u.strengthBoard, volumeBoard: u.volumeBoard, bodyWeightKg, strengthFormula: u.strengthFormula, weightClass: cls && className(cls) };
};
const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

type Pooled = { id: string; name: string | null; username: string | null; avatarUrl: string | null; bodyWeightKg: Prisma.Decimal | null; strengthFormula: Formula | null; gymName: string | null };

// Aura: who is ahead at your gym, in your city or among the people you follow.
@Injectable()
export class AuraService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly streaks: StreakService,
  ) {}

  async settings(me: string) {
    return settingsView(await this.prisma.user.findUniqueOrThrow({ where: { id: me }, select: SETTINGS }));
  }

  async setSettings(me: string, change: AuraSettingsChange) {
    return settingsView(await this.prisma.user.update({ where: { id: me }, data: change, select: SETTINGS }));
  }

  async board(me: string, q: BoardQuery) {
    const membership = await this.prisma.gymMember.findFirst({ where: { userId: me, gymId: q.gymId, status: 'ACTIVE' }, select: { gym: { select: { name: true, city: true } } } });
    if (!membership) throw notInGym();
    const gym = membership.gym;
    const city = gym.city?.trim() || null;
    const mine = await this.prisma.user.findUniqueOrThrow({ where: { id: me }, select: { id: true, name: true, username: true, avatarUrl: true, ...SETTINGS } });
    const lifts = q.board === 'STRENGTH';
    const myClass = weightClass(mine.bodyWeightKg === null ? null : Number(mine.bodyWeightKg), mine.strengthFormula);
    const byClass = q.weightClass && (lifts || q.board === 'VOLUME');

    // Who is on the board. Others only if they can be shown to me; private profiles only to people they accepted.
    const inCity: Prisma.GymWhereInput = { city: { equals: city ?? '', mode: 'insensitive' } };
    const scope: Prisma.UserWhereInput =
      q.scope === 'GYM' ? { gymMemberships: { some: { gymId: q.gymId, status: 'ACTIVE' } } }
      : q.scope === 'CITY' ? (city ? { cityBoard: true, gymMemberships: { some: { status: 'ACTIVE', gym: inCity } } } : { id: { in: [] } })
      : followedBy(me);
    const board: Prisma.UserWhereInput =
      lifts ? { strengthBoard: true, bodyWeightKg: { not: null }, strengthFormula: { not: null } }
      : q.board === 'VOLUME' ? { volumeBoard: true }
      : {};
    const rows = await this.prisma.user.findMany({
      where: { ...reachable(me), ...scope, ...board, id: { not: me }, OR: [{ privacy: 'PUBLIC' }, followedBy(me)] },
      select: {
        id: true, name: true, username: true, avatarUrl: true, bodyWeightKg: true, strengthFormula: true,
        gymMemberships: { where: { status: 'ACTIVE', ...(q.scope === 'CITY' ? { gym: inCity } : { gymId: q.gymId }) }, select: { gym: { select: { name: true } } }, take: 1 },
      },
      take: POOL_MAX,
    });
    const meIn = (q.scope !== 'CITY' || (mine.cityBoard && !!city)) && (!lifts || (mine.strengthBoard && !!myClass)) && (q.board !== 'VOLUME' || mine.volumeBoard);
    let pool: Pooled[] = rows.map((r) => ({ id: r.id, name: r.name, username: r.username, avatarUrl: r.avatarUrl, bodyWeightKg: r.bodyWeightKg, strengthFormula: r.strengthFormula, gymName: r.gymMemberships[0]?.gym.name ?? null }));
    if (meIn) pool.push({ id: me, name: mine.name, username: mine.username, avatarUrl: mine.avatarUrl, bodyWeightKg: mine.bodyWeightKg, strengthFormula: mine.strengthFormula, gymName: gym.name });
    if (byClass) pool = myClass ? pool.filter((p) => weightClass(p.bodyWeightKg === null ? null : Number(p.bodyWeightKg), p.strengthFormula) === myClass) : [];

    const scores = await this.scores(pool, q);
    const ranked = rank(pool, (p) => scores.get(p.id) ?? 0);
    const text = (s: number) => {
      if (q.board === 'STREAK') return `${s} ${s === 1 ? 'day' : 'days'}`;
      if (q.board === 'CONSISTENCY') return `${s} ${s === 1 ? 'check-in' : 'check-ins'}`;
      if (q.board === 'VOLUME') return `${Math.round(s / 100) / 10} t`;
      return `${s.toFixed(1)} pts`;
    };
    const items = ranked.map((r) => ({
      rank: r.rank,
      person: { userId: r.row.id, name: r.row.name, username: r.row.username, avatarUrl: r.row.avatarUrl },
      isMe: r.row.id === me,
      score: q.board === 'VOLUME' ? Math.round(r.score / 100) / 10 : r.score, // volume in tonnes
      text: text(r.score),
      gymName: r.row.gymName,
    }));
    return {
      board: q.board,
      scope: q.scope,
      period: q.period,
      exercise: q.exercise,
      exerciseName: exerciseName(q.exercise),
      longest: q.longest,
      weightClass: byClass,
      myClass: myClass && className(myClass),
      gymName: gym.name,
      city,
      joined: { city: mine.cityBoard, strength: mine.strengthBoard, volume: mine.volumeBoard },
      needsBodyWeight: lifts && !myClass,
      items: items.slice(0, BOARD_SIZE),
      me: items.find((i) => i.isMe) ?? null,
    };
  }

  // Scores by person. Volume in kg; the view turns it into tonnes.
  private async scores(pool: readonly Pooled[], q: BoardQuery): Promise<Map<string, number>> {
    const ids = pool.map((p) => p.id);
    if (!ids.length) return new Map();
    const today = istDateString();
    const from = q.period === 'WEEK' ? mondayOf(today) : q.period === 'MONTH' ? `${today.slice(0, 8)}01` : '2000-01-01';
    if (q.board === 'STREAK') {
      if (!q.longest) return this.streaks.liveCurrent(ids);
      const rows = await this.prisma.streak.findMany({ where: { userId: { in: ids } }, select: { userId: true, longestStreak: true } });
      return new Map(rows.map((r) => [r.userId, r.longestStreak]));
    }
    if (q.board === 'CONSISTENCY') {
      const rows = await this.prisma.$queryRaw<{ userId: string; n: bigint }[]>`
        SELECT "userId", COUNT(DISTINCT "checkInDate") AS n FROM "check_ins"
        WHERE "userId" = ANY(${ids}::uuid[]) AND "voidedAt" IS NULL AND "checkInDate" >= ${fromDateOnly(from)}
        GROUP BY "userId"`;
      return new Map(rows.map((r) => [r.userId, Number(r.n)]));
    }
    if (q.board === 'VOLUME') {
      // Only workouts on days with a gym check-in count. Weights are self-reported.
      const rows = await this.prisma.$queryRaw<{ userId: string; kg: Prisma.Decimal }[]>`
        SELECT w."userId", SUM(w."totalVolumeKg") AS kg FROM "workout_logs" w
        WHERE w."userId" = ANY(${ids}::uuid[]) AND w."loggedOn" >= ${fromDateOnly(from)}
          AND EXISTS (SELECT 1 FROM "check_ins" c WHERE c."userId" = w."userId" AND c."checkInDate" = w."loggedOn" AND c."voidedAt" IS NULL)
        GROUP BY w."userId"`;
      return new Map(rows.map((r) => [r.userId, Number(r.kg)]));
    }
    // Strength: the heaviest verified set in the lift, adjusted for body weight.
    const best = await this.prisma.lift.groupBy({ by: ['userId'], where: { userId: { in: ids }, exercise: q.exercise, status: 'VERIFIED' }, _max: { weightKg: true } });
    const people = new Map(pool.map((p) => [p.id, p]));
    return new Map(best.map((b) => {
      const p = people.get(b.userId)!;
      return [b.userId, dots(Number(b._max.weightKg ?? 0), p.bodyWeightKg === null ? null : Number(p.bodyWeightKg), p.strengthFormula)];
    }));
  }
}
