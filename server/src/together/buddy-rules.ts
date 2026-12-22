import { addDays } from '../common/date-only.js';
import { missedDaysBetween } from '../check-ins/streak-engine.js';
import type { IsExcused } from '../check-ins/streak-engine.js';
import { BUDDY_GAP_DAYS } from './together.constants.js';

// The rules of a streak together, with no database. A day counts when both people checked in. The streak survives
// BUDDY_GAP_DAYS days in a row without a shared day, and days either of them paused are skipped.

export interface BuddyState {
  current: number;
  longest: number;
  start: string | null;
  last: string | null; // the last day both checked in
}

export type BuddyStatus = 'NONE' | 'DONE_TODAY' | 'ALIVE' | 'BROKEN';

// The state after both checked in on `day`; the same state when that day already counts.
export function addSharedDay(state: BuddyState, day: string, excused: IsExcused): BuddyState {
  if (state.last !== null && state.last >= day) return state;
  const keeps = state.last !== null && missedDaysBetween(state.last, day, excused, BUDDY_GAP_DAYS + 1).length <= BUDDY_GAP_DAYS;
  const current = keeps ? state.current + 1 : 1;
  return { current, longest: Math.max(state.longest, current), start: keeps ? state.start : day, last: day };
}

// What to show today. endsToday: without a shared check-in today, it is broken tomorrow.
export function viewBuddy(state: BuddyState, today: string, excused: IsExcused): { status: BuddyStatus; current: number; endsToday: boolean } {
  if (state.last === null) return { status: 'NONE', current: 0, endsToday: false };
  if (state.last >= today) return { status: 'DONE_TODAY', current: state.current, endsToday: false };
  if (missedDaysBetween(state.last, today, excused, BUDDY_GAP_DAYS + 1).length > BUDDY_GAP_DAYS) {
    return { status: 'BROKEN', current: 0, endsToday: false };
  }
  const endsToday = missedDaysBetween(state.last, addDays(today, 1), excused, BUDDY_GAP_DAYS + 1).length > BUDDY_GAP_DAYS;
  return { status: 'ALIVE', current: state.current, endsToday };
}

// A pair is stored once, with the smaller id first.
export const pairOf = (a: string, b: string): { userAId: string; userBId: string } =>
  a < b ? { userAId: a, userBId: b } : { userAId: b, userBId: a };
