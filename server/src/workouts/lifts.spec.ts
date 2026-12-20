import { describe, expect, it } from 'vitest';
import { bestSet, recordHistory, volumeKg, weekStart } from './lifts.js';
import { workoutSchema } from './workouts.schemas.js';

const lift = (weightKg: number, reps: number, performedOn: string, n = 0) => ({ weightKg, reps, performedOn, createdAt: new Date(n) });

describe('lift rules', () => {
  it('picks the heaviest set, then the one with more reps, and skips bodyweight', () => {
    expect(bestSet([{ reps: 10, weightKg: 60 }, { reps: 3, weightKg: 80 }, { reps: 5, weightKg: 80 }])).toEqual({ reps: 5, weightKg: 80 });
    expect(bestSet([{ reps: 20, weightKg: 0 }])).toBeNull();
  });

  it('adds up volume without losing decimals', () => {
    expect(volumeKg([{ reps: 10, weightKg: 22.35 }, { reps: 10, weightKg: 22.35 }, { reps: 10, weightKg: 22.35 }])).toBe(670.5);
    expect(volumeKg([])).toBe(0);
  });

  it('keeps only the lifts that raised the record, also when logged out of order', () => {
    const all = [lift(90, 1, '2026-03-01'), lift(80, 5, '2026-01-01'), lift(80, 5, '2026-02-01'), lift(80, 6, '2026-02-02'), lift(85, 1, '2026-04-01')];
    expect(recordHistory(all).map((l) => [l.weightKg, l.reps])).toEqual([[80, 5], [80, 6], [90, 1]]);
    expect(recordHistory([lift(100, 1, '2026-01-01', 2), lift(90, 1, '2026-01-01', 1)]).map((l) => l.weightKg)).toEqual([90, 100]);
  });

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // a Sunday
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
  });
});

describe('workoutSchema', () => {
  const sets = [{ reps: 5, weightKg: 82.5 }];
  const ok = (exercise: unknown) => workoutSchema.safeParse({ exercises: [exercise] }).success;

  it('wants a known exercise or a name, not both and not neither', () => {
    expect(ok({ exercise: 'SQUAT', sets })).toBe(true);
    expect(ok({ name: 'Cable fly', sets })).toBe(true);
    expect(ok({ exercise: 'SQUAT', name: 'Squat', sets })).toBe(false);
    expect(ok({ sets })).toBe(false);
    expect(ok({ exercise: 'YOGA', sets })).toBe(false);
  });

  it('refuses impossible sets', () => {
    for (const set of [{ reps: 0, weightKg: 10 }, { reps: 101, weightKg: 10 }, { reps: 1.5, weightKg: 10 }, { reps: 5, weightKg: -1 }, { reps: 5, weightKg: 1001 }, { reps: 5, weightKg: 1.005 }]) {
      expect([set, ok({ exercise: 'SQUAT', sets: [set] })]).toEqual([set, false]);
    }
    expect(ok({ exercise: 'SQUAT', sets: [] })).toBe(false);
  });
});
