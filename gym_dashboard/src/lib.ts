import { useEffect, useState } from 'react'
import type { paths } from '@shared/openapi'
import type { Me, Membership } from '@shared/types.ts'
import { create } from './store'

export { rupees, rupeesShort, plural, initials, firstName, formatPhone, toIndianPhone, parseAmount, parseIntIn, oneLine } from '@lib/format.ts'
export { todayIST, dayOf, addDays, daysBetween, formatDay, formatRange, relativeDay, formatTime, ago, weekday as weekdayShort } from '@lib/dates.ts'

type Verb = 'post' | 'put' | 'patch' | 'delete'
/** The JSON body of a route, from the API's OpenAPI types. */
export type BodyOf<P extends keyof paths, V extends Verb> = paths[P][V] extends { requestBody: { content: { 'application/json': infer B } } } ? B : never

// Routing: #/members/123?tab=fees
export function useRoute() {
  const read = () => window.location.hash.slice(1) || '/'
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const [path = '/', search = ''] = route.split('?')
  return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(search) }
}
export const go = (path: string) => { window.location.hash = path }
export const href = (path: string) => `#${path}`

// The gym being managed, kept between visits.
const GYM_KEY = 'calfit.dashboard.gym'
export const useGymChoice = create(() => ({ gymId: localStorage.getItem(GYM_KEY) }))
export function chooseGym(gymId: string) {
  localStorage.setItem(GYM_KEY, gymId)
  useGymChoice.set({ gymId })
}
export const ownedGyms = (me: Me | undefined): Membership[] => me?.gyms.filter((g) => g.role === 'OWNER' && g.status === 'ACTIVE') ?? []

export const fullDate = (instant: string) => new Date(instant).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const monthName = (yyyyMm: string) => new Date(`${yyyyMm}-01T00:00:00Z`).toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' })

/** Rows to a CSV file the browser saves. Values are quoted; formulas are defused for spreadsheets. */
export function saveCsv(fileName: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return `"${s.replace(/"/g, '""')}"`
  }
  const text = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}
