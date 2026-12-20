import { Injectable } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import { issuesToException } from '../common/validation/validation-pipe.js';
import { Prisma } from '../generated/prisma/client.js';
import type { Lift, WorkoutLog } from '../generated/prisma/client.js';
import { GymAccessService } from '../gyms/gym-access.service.js';
import { conflict } from '../gyms/gym-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PostWriterService } from '../social/post-writer.service.js';
import { beats, bestSet, recordHistory, volumeKg, weekStart } from './lifts.js';
import type { SetEntry } from './lifts.js';
import { liftNotFound, workoutNotFound } from './workout-errors.js';
import {
  EXERCISES,
  MAX_WORKOUTS_PER_DAY,
  VOLUME_WEEKS,
  WORKOUT_MAX_DAYS_BACK,
  exerciseName,
} from './workouts.constants.js';
import type { WorkoutDto, WorkoutListQuery } from './workouts.schemas.js';

export interface WorkoutExercise {
  exercise: string | null;
  name: string;
  sets: SetEntry[];
}

export const toLiftView = (lift: Lift) => ({
  liftId: lift.id,
  exercise: lift.exercise,
  name: exerciseName(lift.exercise),
  weightKg: Number(lift.weightKg),
  reps: lift.reps,
  performedOn: toDateOnly(lift.performedOn),
  status: lift.status,
  // Only a gym can confirm a lift, and it is asked once.
  canRequestVerification: lift.status === 'SELF_REPORTED' && lift.gymId !== null,
  createdAt: lift.createdAt,
});
export type LiftView = ReturnType<typeof toLiftView>;

const toWorkoutView = (w: WorkoutLog) => {
  const exercises = (w.exercises ?? []) as unknown as WorkoutExercise[];
  return {
    workoutId: w.id,
    gymId: w.gymId,
    loggedOn: toDateOnly(w.loggedOn),
    title: w.title,
    durationMin: w.durationMin,
    totalVolumeKg: Number(w.totalVolumeKg),
    setsCount: exercises.reduce((n, e) => n + e.sets.length, 0),
    exercises,
    createdAt: w.createdAt,
  };
};

// createdAt is for ordering only.
const withoutCreated = ({ createdAt: _createdAt, ...view }: LiftView) => view;

// A person's own workouts and records. Logging keeps working when a gym is read-only or suspended: the log belongs
// to the person, not to the gym.
@Injectable()
export class WorkoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
    private readonly posts: PostWriterService,
  ) {}

  async log(userId: string, dto: WorkoutDto) {
    if (dto.id) {
      const saved = await this.prisma.workoutLog.findUnique({ where: { id: dto.id } });
      if (saved) return this.alreadySaved(userId, saved);
    }
    const today = istDateString();
    const loggedOn = dto.loggedOn ?? today;
    if (loggedOn > today) throw issuesToException([{ message: 'The date cannot be in the future', path: ['loggedOn'] }]);
    if (loggedOn < addDays(today, -WORKOUT_MAX_DAYS_BACK)) {
      throw issuesToException([{ message: 'The date can be at most one year ago', path: ['loggedOn'] }]);
    }
    if (dto.gymId) await this.access.requireMember(userId, dto.gymId);

    const exercises: WorkoutExercise[] = dto.exercises.map((e) => ({
      exercise: e.exercise ?? null,
      name: e.exercise ? exerciseName(e.exercise) : e.name!,
      sets: e.sets,
    }));
    const best = new Map<string, SetEntry>(); // the same exercise twice in a workout is one lift
    for (const e of exercises) {
      const set = bestSet(e.sets);
      const known = e.exercise ? best.get(e.exercise) : undefined;
      if (e.exercise && set && (!known || beats(set, known))) best.set(e.exercise, set);
    }
    const day = fromDateOnly(loggedOn);

    let workout: WorkoutLog & { lifts: Lift[] };
    try {
      workout = await this.prisma.$transaction(async (tx) => {
        // Requests of one person take turns, so the daily limit holds.
        await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
        if ((await tx.workoutLog.count({ where: { userId, loggedOn: day } })) >= MAX_WORKOUTS_PER_DAY) {
          throw conflict('TOO_MANY_WORKOUTS', `You can log up to ${MAX_WORKOUTS_PER_DAY} workouts a day.`);
        }
        return tx.workoutLog.create({
          data: {
            ...(dto.id ? { id: dto.id } : {}),
            userId,
            gymId: dto.gymId ?? null,
            loggedOn: day,
            title: dto.title ?? null,
            durationMin: dto.durationMin ?? null,
            totalVolumeKg: volumeKg(exercises.flatMap((e) => e.sets)),
            exercises: exercises as unknown as Prisma.InputJsonValue,
            lifts: {
              create: [...best].map(([exercise, set]) => ({
                userId,
                gymId: dto.gymId ?? null,
                exercise,
                weightKg: set.weightKg,
                reps: set.reps,
                performedOn: day,
              })),
            },
          },
          include: { lifts: true },
        });
      });
    } catch (error) {
      // The same request arrived twice at the same moment.
      if (dto.id && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const saved = await this.prisma.workoutLog.findUnique({ where: { id: dto.id } });
        if (saved) return this.alreadySaved(userId, saved);
      }
      throw error;
    }
    const newRecords = await this.newRecords(userId, workout.id);
    await this.posts.records(userId, workout.id, newRecords);
    return { workout: toWorkoutView(workout), newRecords };
  }

  async list(userId: string, query: WorkoutListQuery) {
    if (query.cursor) {
      const known = await this.prisma.workoutLog.findFirst({ where: { id: query.cursor, userId }, select: { id: true } });
      if (!known) throw issuesToException([{ message: 'Invalid cursor', path: ['cursor'] }]);
    }
    const rows = await this.prisma.workoutLog.findMany({
      where: { userId },
      orderBy: [{ loggedOn: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, query.limit);
    return { items: page.map(toWorkoutView), nextCursor: rows.length > query.limit ? page[page.length - 1]!.id : null };
  }

  async get(userId: string, workoutId: string) {
    const row = isUuid(workoutId) ? await this.prisma.workoutLog.findFirst({ where: { id: workoutId, userId } }) : null;
    if (!row) throw workoutNotFound();
    return toWorkoutView(row);
  }

  // Its lifts go with it, so records and leaderboards fall back to the next best.
  async remove(userId: string, workoutId: string): Promise<void> {
    const gone = isUuid(workoutId) ? await this.prisma.workoutLog.deleteMany({ where: { id: workoutId, userId } }) : { count: 0 };
    if (gone.count === 0) throw workoutNotFound();
  }

  // Totals, volume per week and the current record of every exercise.
  async fitness(userId: string) {
    const thisWeek = weekStart(istDateString());
    const firstWeek = addDays(thisWeek, -7 * (VOLUME_WEEKS - 1));
    const [totals, recent, lifts] = await Promise.all([
      this.prisma.workoutLog.aggregate({ where: { userId }, _count: { _all: true }, _sum: { totalVolumeKg: true } }),
      this.prisma.workoutLog.findMany({
        where: { userId, loggedOn: { gte: fromDateOnly(firstWeek) } },
        select: { loggedOn: true, totalVolumeKg: true },
      }),
      this.prisma.lift.findMany({ where: { userId } }),
    ]);
    const weeks = Array.from({ length: VOLUME_WEEKS }, (_, i) => ({ weekStart: addDays(firstWeek, i * 7), workouts: 0, volumeKg: 0 }));
    for (const w of recent) {
      const week = weeks.find((x) => x.weekStart === weekStart(toDateOnly(w.loggedOn)));
      if (!week) continue;
      week.workouts += 1;
      week.volumeKg = round2(week.volumeKg + Number(w.totalVolumeKg));
    }
    const views = lifts.map(toLiftView);
    const records = EXERCISES.flatMap(({ key }) => {
      const history = recordHistory(views.filter((l) => l.exercise === key));
      const current = history[history.length - 1];
      if (!current) return [];
      const before = history[history.length - 2];
      return [{ ...withoutCreated(current), previous: before ? withoutCreated(before) : null }];
    });
    return {
      totalWorkouts: totals._count._all,
      totalVolumeKg: Number(totals._sum.totalVolumeKg ?? 0),
      weeks,
      records,
    };
  }

  // Every time the record of one exercise went up, newest first.
  async record(userId: string, exercise: string) {
    const lifts = await this.prisma.lift.findMany({ where: { userId, exercise } });
    const history = recordHistory(lifts.map(toLiftView)).reverse().map(withoutCreated);
    return { exercise, name: exerciseName(exercise), timesLogged: lifts.length, history };
  }

  async requestVerification(userId: string, liftId: string) {
    const lift = isUuid(liftId) ? await this.prisma.lift.findFirst({ where: { id: liftId, userId } }) : null;
    if (!lift) throw liftNotFound();
    if (lift.status === 'PENDING') return withoutCreated(toLiftView(lift)); // asked already
    if (lift.status !== 'SELF_REPORTED') throw conflict('LIFT_ALREADY_REVIEWED', 'Your gym has already looked at this lift.');
    if (!lift.gymId) throw conflict('LIFT_HAS_NO_GYM', 'Only a lift logged at a gym can be confirmed.');
    this.access.assertWritable(await this.access.requireMember(userId, lift.gymId));
    await this.prisma.lift.updateMany({
      where: { id: lift.id, status: 'SELF_REPORTED' },
      data: { status: 'PENDING', verificationRequestedAt: new Date() },
    });
    const fresh = await this.prisma.lift.findUnique({ where: { id: lift.id } });
    if (!fresh) throw liftNotFound();
    return withoutCreated(toLiftView(fresh));
  }

  private async alreadySaved(userId: string, saved: WorkoutLog) {
    if (saved.userId !== userId) throw conflict('WORKOUT_ID_TAKEN', 'Please try again.');
    return { workout: toWorkoutView(saved), newRecords: await this.newRecords(userId, saved.id) };
  }

  // The lifts of a workout that beat everything else the person has logged, with what they beat.
  private async newRecords(userId: string, workoutId: string) {
    const mine = await this.prisma.lift.findMany({ where: { workoutId }, orderBy: { exercise: 'asc' } });
    if (mine.length === 0) return [];
    const others = await this.prisma.lift.findMany({
      where: { userId, exercise: { in: mine.map((l) => l.exercise) }, workoutId: { not: workoutId } },
    });
    return mine.map(toLiftView).flatMap((lift) => {
      const rest = others.filter((o) => o.exercise === lift.exercise).map(toLiftView);
      const top = rest.reduce<LiftView | null>((a, b) => (!a || beats(b, a) ? b : a), null);
      if (top && !beats(lift, top)) return [];
      return [{ ...withoutCreated(lift), previous: top ? withoutCreated(top) : null }];
    });
  }
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
