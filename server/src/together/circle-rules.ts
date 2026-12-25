import { missedDaysBetween } from '../check-ins/streak-engine.js';
import type { IsExcused } from '../check-ins/streak-engine.js';

// The rules of a homie circle, with no database. The homie streak goes up by one on each day that the owner and every
// homie checked in. One day that is not complete resets it to 0: there is no rest day. Excused days (a homie's gyms
// were all closed) neither count nor break it. A day "held" by removing a homie who had not checked in keeps the
// streak without adding to it.

export interface HomieState {
  current: number;
  longest: number;
  last: string | null; // the last complete day
  hold: string | null;
}

export type HomieStatus = 'NONE' | 'DONE_TODAY' | 'ALIVE' | 'BROKEN';

// The state after the whole circle checked in on `day`; the same state when that day already counts.
export function completeDay(state: HomieState, day: string, excused: IsExcused): HomieState {
  if (state.last !== null && state.last >= day) return state;
  const alive = state.last !== null && missedDaysBetween(state.last, day, excused, 1).length === 0;
  const base = alive ? state.current : 0;
  const current = state.hold === day ? base : base + 1;
  return { current, longest: Math.max(state.longest, current), last: day, hold: state.hold };
}

// What to show today. ALIVE always needs today: without a complete day it is 0 tomorrow.
export function viewHomie(state: HomieState, today: string, excused: IsExcused): { status: HomieStatus; current: number } {
  if (state.last === null) return { status: 'NONE', current: 0 };
  if (state.last >= today) return { status: 'DONE_TODAY', current: state.current };
  if (missedDaysBetween(state.last, today, excused, 1).length > 0) return { status: 'BROKEN', current: 0 };
  return { status: 'ALIVE', current: state.current };
}

// Who sits where on the ring: today's check-ins first, in the order they came, then everyone still to come.
export function ringOrder<T extends { checkedInAt: Date | null }>(people: T[]): T[] {
  const inn = people.filter((p) => p.checkedInAt).sort((a, b) => a.checkedInAt!.getTime() - b.checkedInAt!.getTime());
  return [...inn, ...people.filter((p) => !p.checkedInAt)];
}

// A day is excused when any one of the people had all their gyms closed: they could not come.
export const anyExcused = (rules: IsExcused[]): IsExcused => (day) => rules.some((r) => r(day));
