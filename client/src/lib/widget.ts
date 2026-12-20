import type { Dashboard, Streak } from '../api/types.ts'
import { addDays, dayOf, formatTime, todayIST } from './dates.ts'
import { lastSevenDays, streakLine, type WeekDay } from './streak.ts'

/** What the app leaves for the home-screen widgets. They never call the API: a background refresh could end the session. */
export interface Snapshot {
  /** The day this was true. */
  day: string
  streak: Pick<Streak, 'status' | 'currentStreak' | 'lastCheckInDate' | 'streakStartDate' | 'restDay' | 'nextBadge'>
  /** Recent days with a check-in. */
  days: string[]
}

export interface WidgetView {
  /** Null when only the server can tell, because days passed since the app was last open. */
  count: number | null
  done: boolean
  line: string
  week: WeekDay[]
  badge: { share: number; line: string }
}

export function snapshotOf(streak: Streak, checkInDays: readonly string[], day = todayIST()): Snapshot {
  const from = addDays(day, -6)
  const days = new Set(checkInDays)
  // Right after a check-in the history still has to load.
  if (streak.lastCheckInDate) days.add(streak.lastCheckInDate)
  const { status, currentStreak, lastCheckInDate, streakStartDate, restDay, nextBadge } = streak
  return { day, days: [...days].filter((d) => d >= from).sort(), streak: { status, currentStreak, lastCheckInDate, streakStartDate, restDay, nextBadge } }
}

/** The snapshot seen on `today`, which can be days after the app was last open. */
export function widgetView(saved: Snapshot | null, today = todayIST()): WidgetView {
  if (!saved) {
    const week = Array.from({ length: 7 }, (_, i): WeekDay => ({ date: addDays(today, i - 6), state: i === 6 ? 'TODAY' : 'BEFORE' }))
    return { count: 0, done: false, line: 'Check in at your gym to start.', week, badge: { share: 0, line: 'Your first badge' } }
  }
  const streak = saved.streak as Streak
  const fresh = saved.day >= today
  const done = streak.lastCheckInDate === today
  const running = streak.currentStreak > 0
  // After a missed day, a rest day, a holiday or the front desk may have saved the streak. Do not guess.
  const known = fresh || !running || streak.lastCheckInDate === addDays(today, -1)

  const week = lastSevenDays(new Set(saved.days), streak, new Set(), today)
    .map((d): WeekDay => (!fresh && d.state !== 'DONE' && d.date >= saved.day && d.date < today ? { ...d, state: 'BEFORE' } : d))

  const next = streak.nextBadge
  const line = !known ? 'Open CALFIT to update.'
    : done ? 'Done for today.'
    : fresh && streak.status !== 'CHECKED_IN_TODAY' ? (streak.status === 'NONE' ? 'Check in at your gym to start.' : streakLine(streak))
    : running ? 'Check in today to keep it going.' : 'Check in today for day 1.'
  return {
    count: known ? streak.currentStreak : null,
    done,
    line,
    week,
    badge: !known ? { share: 0, line: 'Open to update' }
      : !next ? { share: 1, line: 'All badges earned' }
      : { share: Math.min(1, streak.currentStreak / next.threshold), line: `${next.daysToGo} more ${next.daysToGo === 1 ? 'day' : 'days'} to badge` },
  }
}

// ---------------------------------------------------------------- for owners

export interface GymSnapshot {
  gymId: string
  /** Set when the owner has more than one gym. */
  gymName: string | null
  /** When the numbers were loaded. They say so themselves, as they can be hours old. */
  at: string
  active: number
  days: { date: string; count: number }[]
}

export interface GymView {
  title: string
  /** Null when there is no number for today. */
  count: number | null
  line: string
  note: string
  /** The last 7 days, oldest first. Null for days after the app was last open. */
  days: { date: string; count: number | null }[]
}

export const gymSnapshotOf = (d: Dashboard, gymName: string | null, at = new Date().toISOString()): GymSnapshot =>
  ({ gymId: d.gymId, gymName, at, active: d.members.active, days: d.attendance.last7Days })

export function gymView(saved: GymSnapshot | null, today = todayIST()): GymView {
  const counts = new Map(saved?.days.map((d) => [d.date, d.count]))
  const days = Array.from({ length: 7 }, (_, i) => { const date = addDays(today, i - 6); return { date, count: counts.get(date) ?? null } })
  if (!saved) return { title: 'Checked in today', count: null, line: 'For gym owners.', note: 'Open CALFIT to start', days }
  const title = saved.gymName ?? 'Checked in today'
  const count = counts.get(today) ?? null
  // The last day saved was still going on, so its number may be too low.
  if (count === null) return { title, count, line: 'New day.', note: 'Open CALFIT to update', days: days.map((d) => (d.date === dayOf(saved.at) ? { ...d, count: null } : d)) }
  return { title, count, line: `of ${saved.active} ${saved.active === 1 ? 'member' : 'members'}${saved.gymName ? ' today' : ''}`, note: `At ${formatTime(saved.at)}`, days }
}
