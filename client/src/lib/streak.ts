import type { Streak } from '../api/types.ts'
import { addDays, formatDay, todayIST } from './dates.ts'

export type DayState = 'DONE' | 'REST' | 'HOLIDAY' | 'MISSED' | 'TODAY' | 'BEFORE'
export interface WeekDay { date: string; state: DayState }

/** Streak lengths that earn a badge (docs, engine specifications). */
export const BADGE_STEPS = [3, 7, 14, 30, 60, 100, 200, 365, 500]

/**
 * The last 7 days, ending today.
 *
 * The API does not list used rest days, but they follow from its rules: a day without a check-in inside
 * the running streak was either excused by a holiday or forgiven as the rest day. Otherwise the streak had ended.
 * A holiday excuses a day only when every gym of the person was closed, so `holidays` must hold only those days.
 */
export function lastSevenDays(checkInDays: ReadonlySet<string>, streak: Streak, holidays: ReadonlySet<string>, today = todayIST()): WeekDay[] {
  const first = [...checkInDays].sort()[0]
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6)
    return { date, state: state(date) }
  })

  function state(date: string): DayState {
    if (checkInDays.has(date)) return 'DONE'
    if (date === today) return 'TODAY'
    if (holidays.has(date)) return 'HOLIDAY'
    if (!first || date < first) return 'BEFORE'
    const { streakStartDate: start, lastCheckInDate: last, restDay } = streak
    if (start && last && date > start && date < last) return 'REST'
    if (last && date > last && restDay.pending) return 'REST'
    return 'MISSED'
  }
}

export function streakLine(s: Streak): string {
  switch (s.status) {
    case 'NONE': return 'Scan the code at your gym to start your streak.'
    case 'BROKEN': return 'New start. Check in today for day 1.'
    case 'CHECKED_IN_TODAY': return s.nextBadge ? `${s.nextBadge.daysToGo} more ${s.nextBadge.daysToGo === 1 ? 'day' : 'days'} to the ${s.nextBadge.name} badge.` : 'Done for today.'
    case 'ALIVE': return s.pause?.active ? `Paused until ${formatDay(s.pause.endDate)}. Your streak is safe.` : s.restDay.pending ? 'Rest day used. Check in today to keep it.' : 'Check in today to keep it going.'
  }
}
