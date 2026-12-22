import { addDays } from '../common/date-only.js';
import { monthOf } from '../common/ist-boundaries.js';
import type { IsExcused } from './streak-engine.js';

// Pausing a streak: days off for travel or illness. A paused day is excused like a gym holiday: it neither counts nor
// breaks the streak. Pure rules; dates are IST days as YYYY-MM-DD.

export const PAUSE_MAX_DAYS = 7; // one pause
export const PAUSE_DAYS_PER_MONTH = 7; // all pauses in one calendar month

export interface PauseSpan {
  start: string;
  end: string; // inclusive
}

export const pausedRule =
  (spans: readonly PauseSpan[]): IsExcused =>
  (day) =>
    spans.some((s) => s.start <= day && day <= s.end);

export const either =
  (...rules: IsExcused[]): IsExcused =>
  (day) =>
    rules.some((rule) => rule(day));

export function daysOf({ start, end }: PauseSpan): string[] {
  const days: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

// Paused days in the month of `day`.
export function usedInMonth(spans: readonly PauseSpan[], day: string): number {
  const month = monthOf(day);
  return spans.flatMap(daysOf).filter((d) => monthOf(d) === month).length;
}

// The month that a new pause would take past its limit, or null when it fits.
export function overLimit(spans: readonly PauseSpan[], next: PauseSpan): string | null {
  const all = [...spans, next];
  for (const day of daysOf(next)) if (usedInMonth(all, day) > PAUSE_DAYS_PER_MONTH) return monthOf(day);
  return null;
}
