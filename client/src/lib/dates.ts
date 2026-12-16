/** All gym days are calendar days in India (UTC+05:30, no daylight saving). */
const IST_MS = 5.5 * 3600_000
const DAY_MS = 86_400_000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const ist = (at: string | number) => new Date(new Date(at).getTime() + IST_MS)
const utc = (day: string) => new Date(`${day}T00:00:00Z`)

export const todayIST = (now = Date.now()) => ist(now).toISOString().slice(0, 10)
export const dayOf = (instant: string) => ist(instant).toISOString().slice(0, 10)
export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * DAY_MS).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string) => Math.round((utc(to).getTime() - utc(from).getTime()) / DAY_MS)
export const weekday = (day: string) => DAYS[utc(day).getUTCDay()] as string
export const dayNumber = (day: string) => Number(day.slice(8, 10))

/** "13 Dec", with the year when it is not this year. */
export function formatDay(day: string, today = todayIST()) {
  const text = `${dayNumber(day)} ${MONTHS[Number(day.slice(5, 7)) - 1]}`
  return day.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${day.slice(0, 4)}`
}
export const formatRange = (from: string, to: string) => `${formatDay(from)} to ${formatDay(to)}`

export function relativeDay(day: string, today = todayIST()) {
  const n = daysBetween(today, day)
  if (n === 0) return 'Today'
  if (n === -1) return 'Yesterday'
  if (n === 1) return 'Tomorrow'
  return `${weekday(day)}, ${formatDay(day, today)}`
}

export function formatTime(instant: string) {
  const d = ist(instant)
  const h = d.getUTCHours()
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

export function ago(instant: string, now = Date.now()) {
  const min = Math.floor((now - new Date(instant).getTime()) / 60_000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  if (min < 1440 && dayOf(instant) === todayIST(now)) return `${Math.floor(min / 60)} h ago`
  return `${relativeDay(dayOf(instant), todayIST(now))}, ${formatTime(instant)}`
}

/** The same inside a sentence: "sent today, 7:10 am" but "sent Wed, 9 Dec". */
export const agoInline = (instant: string) => ago(instant).replace(/^(Just|Today|Yesterday)/, (w) => w.toLowerCase())

export const monthShort = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] as string
export const monthTitle = (month: string) => `${LONG_MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`
export const addMonths = (month: string, n: number) => {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** Weeks of a month, Monday first; null outside the month. */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`
  const count = daysBetween(first, `${addMonths(month, 1)}-01`)
  const cells: (string | null)[] = Array((utc(first).getUTCDay() + 6) % 7).fill(null)
  for (let i = 0; i < count; i++) cells.push(addDays(first, i))
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

/** "05/09/1998" to "1998-09-05", or null when it is not a real date. */
export function parseDayInput(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text)
  if (!m) return null
  const day = `${m[3]}-${m[2]}-${m[1]}`
  const d = utc(day)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day ? day : null
}
/** Adds the slashes while someone types a date. */
export const maskDayInput = (text: string) => {
  const d = text.replace(/\D/g, '').slice(0, 8)
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/')
}
export function ageOn(birth: string, today = todayIST()) {
  return Number(today.slice(0, 4)) - Number(birth.slice(0, 4)) - (today.slice(5) < birth.slice(5) ? 1 : 0)
}
