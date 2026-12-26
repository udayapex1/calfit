// Aura boards: pure rules, no database.

export type Formula = 'MEN' | 'WOMEN';

// DOTS coefficients (IPF). Body weight is clamped to the range the formula was fitted on.
const DOTS: Record<Formula, { c: readonly number[]; max: number }> = {
  MEN: { c: [-0.000001093, 0.0007391293, -0.1918759221, 24.0900756, -307.75076], max: 210 },
  WOMEN: { c: [-0.0000010706, 0.0005158568, -0.1126655495, 13.6175032, -57.96288], max: 150 },
};

/** Strength adjusted for body weight, so every size can win. 0 without a body weight or formula. */
export function dots(kg: number, bodyWeightKg: number | null, formula: Formula | null): number {
  if (!bodyWeightKg || !formula || kg <= 0) return 0;
  const { c, max } = DOTS[formula];
  const bw = Math.min(Math.max(bodyWeightKg, 40), max);
  return Math.round(((kg * 500) / c.reduce((a, k) => a * bw + k, 0)) * 10) / 10;
}

// IPF weight classes: the upper limit of each, in kg. Above the last one is the open class.
const CLASSES: Record<Formula, readonly number[]> = {
  MEN: [59, 66, 74, 83, 93, 105, 120],
  WOMEN: [47, 52, 57, 63, 69, 76, 84],
};

/** "MEN 83" for 74.1 to 83 kg, "MEN 120+" above 120. Null without a body weight or formula. */
export function weightClass(bodyWeightKg: number | null, formula: Formula | null): string | null {
  if (!bodyWeightKg || !formula) return null;
  const limits = CLASSES[formula];
  const top = limits.find((l) => bodyWeightKg <= l);
  return `${formula} ${top ?? `${limits[limits.length - 1]}+`}`;
}

/** "Up to 83 kg" or "Over 120 kg", for people. */
export const className = (cls: string) => (cls.endsWith('+') ? `Over ${cls.split(' ')[1]!.slice(0, -1)} kg` : `Up to ${cls.split(' ')[1]} kg`);

/** Highest first. Equal scores share a rank. Zero is left out. */
export function rank<T>(rows: readonly T[], score: (row: T) => number): { row: T; score: number; rank: number }[] {
  const sorted = rows.map((row) => ({ row, score: score(row) })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  let last = Number.NaN;
  let at = 0;
  return sorted.map((r, i) => {
    if (r.score !== last) { at = i + 1; last = r.score; }
    return { ...r, rank: at };
  });
}
