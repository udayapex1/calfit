import { WEEKDAYS, type Timings, type Weekday } from '@/api/types'

export const DAY_NAME: Record<Weekday, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }
export type Period = [string, string]

export const maskTime = (text: string) => { const d = text.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d }
export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
export const clock = (t: string) => { const [h = 0, m = 0] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}` }
export const periodsText = (p: Period[] | undefined) => (p?.length ? p.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(', ') : 'Closed')

/** The API rules: real times, each period ends after it starts, none overlap. */
export function periodsProblem(periods: Period[]): string | undefined {
  if (periods.some(([a, b]) => !isTime(a) || !isTime(b))) return 'Enter times as HH:MM on a 24-hour clock, for example 06:00 and 22:00.'
  if (periods.some(([a, b]) => b <= a)) return 'Closing time must be after opening time.'
  const sorted = [...periods].sort((x, y) => x[0].localeCompare(y[0]))
  if (sorted.some((p, i) => i > 0 && p[0] < (sorted[i - 1] as Period)[1])) return 'Two periods overlap.'
}
/** Days without a period are left out; an empty object clears the schedule. */
export const cleanTimings = (t: Timings): Timings =>
  Object.fromEntries(WEEKDAYS.filter((d) => t[d]?.length).map((d) => [d, [...(t[d] as Period[])].sort((x, y) => x[0].localeCompare(y[0]))]))
