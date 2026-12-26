import { Injectable } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { daysBetween } from '../common/ist-boundaries.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import type { Prisma } from '../generated/prisma/client.js';
import { tooMany } from '../gyms/gym-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly } from '../social/social-errors.js';
import { adultBornBy, friendOf, reachable } from '../social/visibility.js';
import { exerciseName } from '../workouts/workouts.constants.js';
import { groupChallengeNotFound, notInGym } from './community-errors.js';
import { ENDED_SHOWN_DAYS, MAX_OPEN_GROUP_CHALLENGES } from './community.constants.js';
import type { GroupChallengeDto } from './community.schemas.js';

const PERSON = { id: true, name: true, username: true, avatarUrl: true } as const;
type PersonRow = { id: string; name: string | null; username: string | null; avatarUrl: string | null };
const lite = (u: PersonRow) => ({ userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl });
type Row = Prisma.GroupChallengeGetPayload<{ include: { creator: { select: typeof PERSON }; members: { select: { userId: true } } } }>;
interface Score { value: number; text: string }

const titleOf = (r: Pick<Row, 'kind' | 'goal' | 'exercise'>) => (r.kind === 'CHECK_INS' ? `${r.goal} check-ins` : `Best ${exerciseName(r.exercise ?? '').toLowerCase()}`);

// Challenges for many people (docs: CALFIT logic, Community): a whole gym or the creator's friends, for 7, 14 or 30 days
// from the day it is made. Check-in days towards a goal, or the best set of one lift (lifts the gym did not reject).
@Injectable()
export class GroupChallengesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(me: string, dto: GroupChallengeDto) {
    await this.adult(me);
    if (dto.scope === 'GYM' && !(await this.inGym(me, dto.gymId!))) throw notInGym();
    const today = istDateString();
    const open = await this.prisma.groupChallenge.count({ where: { creatorId: me, endDate: { gte: fromDateOnly(today) } } });
    if (open >= MAX_OPEN_GROUP_CHALLENGES) throw tooMany('TOO_MANY_CHALLENGES', `You can run ${MAX_OPEN_GROUP_CHALLENGES} group challenges at once. Wait for one to end.`);
    const row = await this.prisma.groupChallenge.create({
      data: {
        creatorId: me,
        scope: dto.scope,
        gymId: dto.scope === 'GYM' ? dto.gymId! : null,
        kind: dto.kind,
        goal: dto.kind === 'CHECK_INS' ? dto.goal! : null,
        exercise: dto.kind === 'LIFT' ? dto.exercise! : null,
        days: dto.days,
        startDate: fromDateOnly(today),
        endDate: fromDateOnly(addDays(today, dto.days - 1)),
        members: { create: { userId: me } },
      },
      include: this.include(),
    });
    return this.view(me, row, true);
  }

  // What I can see: my gyms' challenges and my friends' (and my own), running or ended in the last days.
  async list(me: string, gymId?: string) {
    await this.adult(me);
    const gyms = (await this.prisma.gymMember.findMany({ where: { userId: me, status: 'ACTIVE' }, select: { gymId: true } })).map((g) => g.gymId);
    if (gymId && !gyms.includes(gymId)) throw notInGym();
    const since = fromDateOnly(addDays(istDateString(), -ENDED_SHOWN_DAYS));
    const rows = await this.prisma.groupChallenge.findMany({
      where: {
        endDate: { gte: since },
        OR: gymId
          ? [{ scope: 'GYM', gymId }]
          : [{ scope: 'GYM', gymId: { in: gyms } }, { scope: 'FRIENDS', creatorId: me }, { scope: 'FRIENDS', creator: { ...reachable(me), ...friendOf(me) } }],
      },
      orderBy: [{ endDate: 'desc' }, { createdAt: 'desc' }],
      take: 50,
      include: this.include(),
    });
    const items = await Promise.all(rows.map((r) => this.view(me, r, false)));
    // Running ones first, the ones I am in before the rest.
    items.sort((a, b) => Number(b.status === 'ACTIVE') - Number(a.status === 'ACTIVE') || Number(b.joined) - Number(a.joined));
    return { items };
  }

  async one(me: string, challengeId: string) {
    return this.view(me, await this.visible(me, challengeId), true);
  }

  async join(me: string, challengeId: string) {
    const row = await this.visible(me, challengeId);
    if (row.endDate < fromDateOnly(istDateString())) throw groupChallengeNotFound();
    await this.prisma.groupChallengeMember.createMany({ data: [{ challengeId: row.id, userId: me }], skipDuplicates: true });
    return this.one(me, row.id);
  }

  async leave(me: string, challengeId: string) {
    const row = await this.visible(me, challengeId);
    if (row.creatorId === me) throw groupChallengeNotFound(); // the creator deletes it instead
    await this.prisma.groupChallengeMember.deleteMany({ where: { challengeId: row.id, userId: me } });
  }

  async remove(me: string, challengeId: string) {
    const row = isUuid(challengeId) ? await this.prisma.groupChallenge.findFirst({ where: { id: challengeId, creatorId: me } }) : null;
    if (!row) throw groupChallengeNotFound();
    await this.prisma.groupChallenge.delete({ where: { id: row.id } });
  }

  // ---------------------------------------------------------------- helpers

  private include() {
    return { creator: { select: PERSON }, members: { select: { userId: true } } } as const;
  }

  private async visible(me: string, challengeId: string): Promise<Row> {
    await this.adult(me);
    const row = isUuid(challengeId) ? await this.prisma.groupChallenge.findUnique({ where: { id: challengeId }, include: this.include() }) : null;
    if (!row) throw groupChallengeNotFound();
    const ok = row.scope === 'GYM'
      ? await this.inGym(me, row.gymId!)
      : row.creatorId === me || (await this.prisma.user.count({ where: { id: row.creatorId, ...reachable(me), ...friendOf(me) } })) > 0;
    if (!ok) throw groupChallengeNotFound();
    return row;
  }

  private async inGym(me: string, gymId: string) {
    return (await this.prisma.gymMember.count({ where: { gymId, userId: me, status: 'ACTIVE' } })) > 0;
  }

  private async adult(me: string) {
    const ok = await this.prisma.user.count({ where: { id: me, status: 'ACTIVE', profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } } });
    if (!ok) throw adultsOnly();
  }

  // The list shows four faces and my own score; one challenge shows everyone, best first.
  private async view(me: string, row: Row, full: boolean) {
    const today = istDateString();
    const ended = toDateOnly(row.endDate) < today;
    const ids = row.members.map((m) => m.userId);
    const shown = full ? ids : ids.filter((id) => id === me).concat(ids.filter((id) => id !== me).slice(0, 3));
    const people = await this.prisma.user.findMany({ where: { id: { in: shown }, OR: [{ id: me }, reachable(me)] }, select: PERSON });
    const board = await Promise.all(people.map(async (p) => {
      const score = await this.score(row, p.id, today);
      return { person: lite(p), isMe: p.id === me, value: score.value, text: score.text, reached: row.kind === 'CHECK_INS' && score.value >= (row.goal ?? Infinity) };
    }));
    board.sort((a, b) => b.value - a.value);
    const gym = row.gymId ? await this.prisma.gym.findUnique({ where: { id: row.gymId }, select: { name: true } }) : null;
    return {
      challengeId: row.id,
      title: titleOf(row),
      scope: row.scope,
      gymId: row.gymId,
      gymName: gym?.name ?? null,
      kind: row.kind,
      goal: row.goal,
      exercise: row.exercise,
      days: row.days,
      startDate: toDateOnly(row.startDate),
      endDate: toDateOnly(row.endDate),
      daysLeft: ended ? 0 : daysBetween(today, toDateOnly(row.endDate)) + 1,
      status: ended ? ('DONE' as const) : ('ACTIVE' as const),
      creator: lite(row.creator),
      mine: row.creatorId === me,
      joined: ids.includes(me),
      memberCount: ids.length,
      board,
    };
  }

  // Within the challenge's days, up to today.
  private async score(row: Pick<Row, 'kind' | 'exercise' | 'startDate' | 'endDate'>, userId: string, today: string): Promise<Score> {
    const start = row.startDate;
    const end = row.endDate < fromDateOnly(today) ? row.endDate : fromDateOnly(today);
    if (row.kind === 'CHECK_INS') {
      const days = await this.prisma.checkIn.findMany({ where: { userId, voidedAt: null, checkInDate: { gte: start, lte: end } }, select: { checkInDate: true }, distinct: ['checkInDate'] });
      const n = days.length;
      return { value: n, text: `${n} ${n === 1 ? 'check-in' : 'check-ins'}` };
    }
    const best = await this.prisma.lift.findFirst({
      where: { userId, exercise: row.exercise!, status: { not: 'REJECTED' }, performedOn: { gte: start, lte: end } },
      orderBy: [{ weightKg: 'desc' }, { reps: 'desc' }],
      select: { weightKg: true, reps: true },
    });
    if (!best) return { value: 0, text: 'No lift yet' };
    const kg = Number(best.weightKg);
    return { value: kg * 1000 + best.reps, text: `${kg} kg × ${best.reps}` };
  }
}
