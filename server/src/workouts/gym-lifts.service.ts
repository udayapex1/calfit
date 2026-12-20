import { Injectable } from '@nestjs/common';
import { toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import { Prisma } from '../generated/prisma/client.js';
import { GymAccessService } from '../gyms/gym-access.service.js';
import { conflict, gymForbidden } from '../gyms/gym-errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { StaffAccessService } from '../plans/staff-access.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { liftNotFound } from './workout-errors.js';
import { LEADERBOARD_SIZE, REVIEW_QUEUE_SIZE, exerciseName } from './workouts.constants.js';
import type { LeaderboardQuery } from './workouts.schemas.js';

interface Ranked {
  rank: bigint;
  place: bigint;
  userId: string;
  name: string | null;
  username: string | null;
  avatarUrl: string | null;
  weightKg: Prisma.Decimal;
  reps: number;
  performedOn: Date;
  status: string;
}

// What a gym does with the lifts of its people: the leaderboard, and confirming records.
@Injectable()
export class GymLiftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
    private readonly staff: StaffAccessService,
    private readonly notifications: NotificationsService,
  ) {}

  // The best lift of each person who is active in the gym now, lifted at this gym. A PRIVATE profile (always the case
  // under 18) is listed for that person only, and a blocked person for neither side. Nobody else's rank shows that
  // someone is missing.
  async leaderboard(userId: string, gymId: string, query: LeaderboardQuery) {
    await this.access.requireMember(userId, gymId);
    const allowed = query.verified ? Prisma.sql`l."status" = 'VERIFIED'` : Prisma.sql`l."status" <> 'REJECTED'`;
    const rows = await this.prisma.$queryRaw<Ranked[]>`
      WITH best AS (
        SELECT DISTINCT ON (l."userId") l."userId", l."weightKg", l."reps", l."performedOn", l."status"::text AS "status"
        FROM "lifts" l
        JOIN "users" u ON u."id" = l."userId" AND u."status" = 'ACTIVE'
          AND (u."privacy" = 'PUBLIC' OR u."id" = ${userId}::uuid)
          AND NOT EXISTS (SELECT 1 FROM "blocks" b
                          WHERE (b."blockerId" = ${userId}::uuid AND b."blockedId" = u."id")
                             OR (b."blockerId" = u."id" AND b."blockedId" = ${userId}::uuid))
        WHERE l."gymId" = ${gymId}::uuid AND l."exercise" = ${query.exercise} AND ${allowed}
          AND EXISTS (SELECT 1 FROM "gym_members" m
                      WHERE m."gymId" = l."gymId" AND m."userId" = l."userId" AND m."status" = 'ACTIVE')
        ORDER BY l."userId", l."weightKg" DESC, l."reps" DESC, (l."status" = 'VERIFIED') DESC, l."performedOn", l."id"
      ), ranked AS (
        SELECT b.*, RANK() OVER (ORDER BY b."weightKg" DESC, b."reps" DESC) AS "rank",
               ROW_NUMBER() OVER (ORDER BY b."weightKg" DESC, b."reps" DESC, b."performedOn", b."userId") AS "place"
        FROM best b
      )
      SELECT r.*, u."name", u."username", u."avatarUrl" FROM ranked r JOIN "users" u ON u."id" = r."userId"
      WHERE r."place" <= ${LEADERBOARD_SIZE} OR r."userId" = ${userId}::uuid
      ORDER BY r."place"`;
    const items = rows.map((r) => ({
      rank: Number(r.rank),
      userId: r.userId,
      name: r.name,
      username: r.username,
      avatarUrl: r.avatarUrl,
      isMe: r.userId === userId,
      weightKg: Number(r.weightKg),
      reps: r.reps,
      performedOn: toDateOnly(r.performedOn),
      verified: r.status === 'VERIFIED',
    }));
    return {
      exercise: query.exercise,
      name: exerciseName(query.exercise),
      verifiedOnly: query.verified,
      items: items.filter((_, i) => Number(rows[i]!.place) <= LEADERBOARD_SIZE),
      me: items.find((i) => i.isMe) ?? null,
    };
  }

  // Lifts waiting for an answer, oldest first. People who left the gym drop out of the list.
  async requests(userId: string, gymId: string) {
    await this.staff.requireStaff(userId, gymId);
    const rows = await this.prisma.lift.findMany({
      where: {
        gymId,
        status: 'PENDING',
        userId: { not: userId }, // nobody confirms their own lift
        user: { gymMemberships: { some: { gymId, status: 'ACTIVE' } } },
      },
      orderBy: [{ verificationRequestedAt: 'asc' }, { id: 'asc' }],
      take: REVIEW_QUEUE_SIZE,
      include: { user: { select: { id: true, name: true, username: true, avatarUrl: true } } },
    });
    return {
      items: rows.map((l) => ({
        liftId: l.id,
        exercise: l.exercise,
        name: exerciseName(l.exercise),
        weightKg: Number(l.weightKg),
        reps: l.reps,
        performedOn: toDateOnly(l.performedOn),
        requestedAt: l.verificationRequestedAt,
        user: l.user,
      })),
      nextCursor: null, // the list gets shorter as it is worked through
    };
  }

  async review(userId: string, gymId: string, liftId: string, approve: boolean) {
    const staff = await this.staff.requireStaff(userId, gymId);
    this.staff.assertWritable(staff);
    const lift = isUuid(liftId) ? await this.prisma.lift.findFirst({ where: { id: liftId, gymId } }) : null;
    if (!lift) throw liftNotFound();
    if (lift.userId === userId) throw gymForbidden();
    const status = approve ? 'VERIFIED' : 'REJECTED';
    // Two people answering at once: the first answer counts.
    const changed = await this.prisma.lift.updateMany({
      where: { id: lift.id, status: 'PENDING' },
      data: { status, reviewedById: userId, reviewedAt: new Date() },
    });
    if (changed.count === 0) throw conflict('LIFT_ALREADY_REVIEWED', 'Someone has already answered this request.');

    const what = `${exerciseName(lift.exercise)}, ${Number(lift.weightKg)} kg x ${lift.reps}`;
    await this.notifications.dispatch([
      {
        userId: lift.userId,
        type: 'LIFT_REVIEWED',
        title: approve ? 'Your lift is verified' : 'Your lift was not verified',
        body: approve ? `${what} now has the verified mark.` : `${what} stays in your history but does not count on the leaderboard.`,
        gymId,
        data: { gymId, liftId: lift.id, exercise: lift.exercise },
      },
    ]);
    return { liftId: lift.id, status };
  }
}
