import { addDays } from '../common/date-only.js';

// Pure rules of lifts and records. A heavier weight wins; with the same weight, more reps win.

export interface SetEntry {
  reps: number;
  weightKg: number;
}
export interface Dated extends SetEntry {
  performedOn: string;
  createdAt: Date;
}

export const beats = (a: SetEntry, b: SetEntry): boolean =>
  a.weightKg > b.weightKg || (a.weightKg === b.weightKg && a.reps > b.reps);

// The best set with weight on it, or null when all were bodyweight.
export function bestSet(sets: readonly SetEntry[]): SetEntry | null {
  let best: SetEntry | null = null;
  for (const set of sets) if (set.weightKg > 0 && (!best || beats(set, best))) best = set;
  return best;
}

// In whole grams-of-10 to keep decimals exact: 3 x 10 x 22.35 is 670.5, not 670.4999.
export const volumeKg = (sets: readonly SetEntry[]): number =>
  sets.reduce((sum, s) => sum + s.reps * Math.round(s.weightKg * 100), 0) / 100;

// Every time the record went up, oldest first. The last one is the current record.
export function recordHistory<T extends Dated>(lifts: readonly T[]): T[] {
  const ordered = [...lifts].sort(
    (a, b) => a.performedOn.localeCompare(b.performedOn) || a.createdAt.getTime() - b.createdAt.getTime(),
  );
  const records: T[] = [];
  for (const lift of ordered) {
    const top = records[records.length - 1];
    if (!top || beats(lift, top)) records.push(lift);
  }
  return records;
}

// Monday of the week of a YYYY-MM-DD date.
export function weekStart(date: string): string {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}
