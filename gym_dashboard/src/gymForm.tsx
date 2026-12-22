import { Copy, LocateFixed, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { WEEKDAYS, type Gym, type Timings, type Weekday } from '@shared/types.ts'
import { Button, IconButton, Input, TextArea } from './ui'

export interface Details { name: string; description: string; address: string; city: string; state: string; pincode: string }
export interface Place { latitude: string; longitude: string; radius: string }
export const detailsOf = (g?: Gym): Details => ({ name: g?.name ?? '', description: g?.description ?? '', address: g?.address ?? '', city: g?.city ?? '', state: g?.state ?? '', pincode: g?.pincode ?? '' })
export const placeOf = (g?: Gym): Place => ({ latitude: g ? String(g.latitude) : '', longitude: g ? String(g.longitude) : '', radius: String(g?.checkInRadiusM ?? 150) })
type Errors = Record<string, string>

export function checkDetails(d: Details): Errors {
  const e: Errors = {}
  if (d.name.trim().length < 2) e.name = 'Enter the gym name.'
  if (d.city.trim().length < 2) e.city = 'Enter the city.'
  if (d.pincode.trim() && !/^\d{6}$/.test(d.pincode.trim())) e.pincode = 'Pincode is 6 digits.'
  return e
}
export const detailsBody = (d: Details) => ({ name: d.name.trim(), description: d.description.trim(), address: d.address.trim(), city: d.city.trim(), state: d.state.trim(), pincode: d.pincode.trim() })

export function checkPlace(p: Place): Errors {
  const e: Errors = {}
  const lat = Number(p.latitude), lng = Number(p.longitude), r = Number(p.radius)
  if (p.latitude.trim() === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) e.latitude = 'Enter a latitude, like 26.9124.'
  if (p.longitude.trim() === '' || !Number.isFinite(lng) || lng < -180 || lng > 180) e.longitude = 'Enter a longitude, like 75.7873.'
  if (!e.latitude && !e.longitude && lat === 0 && lng === 0) e.latitude = 'Enter the real location of the gym.'
  if (!Number.isInteger(r) || r < 50 || r > 500) e.checkInRadiusM = 'Between 50 and 500 metres.'
  return e
}
export const placeBody = (p: Place) => ({ latitude: Number(p.latitude), longitude: Number(p.longitude), checkInRadiusM: Number(p.radius) })

export function DetailsFields({ v, set, errors }: { v: Details; set: (v: Details) => void; errors: Errors }) {
  const f = (k: keyof Details) => ({ value: v[k], onChange: (e: { target: { value: string } }) => set({ ...v, [k]: e.target.value }), error: errors[k] })
  return (
    <div className="space-y-4">
      <Input label="Gym name" required maxLength={80} {...f('name')} placeholder="Iron Temple Fitness" />
      <TextArea label="About the gym" rows={3} maxLength={500} {...f('description')} hint="Shown to people who look up your gym in the app." />
      <Input label="Address" maxLength={200} {...f('address')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="City" required maxLength={60} {...f('city')} />
        <Input label="State" maxLength={60} {...f('state')} />
        <Input label="Pincode" inputMode="numeric" maxLength={6} {...f('pincode')} />
      </div>
    </div>
  )
}

export function PlaceFields({ v, set, errors }: { v: Place; set: (v: Place) => void; errors: Errors }) {
  const [finding, setFinding] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const locate = () => {
    if (!navigator.geolocation) return setProblem('This browser cannot find your location. Type it in.')
    setFinding(true); setProblem(null)
    navigator.geolocation.getCurrentPosition(
      (p) => { setFinding(false); set({ ...v, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) }) },
      () => { setFinding(false); setProblem('Could not get your location. Allow location for this site, or type it in.') },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }
  const lat = Number(v.latitude), lng = Number(v.longitude)
  const known = v.latitude.trim() !== '' && v.longitude.trim() !== '' && Number.isFinite(lat) && Number.isFinite(lng)
  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">Members must be this close to the gym to check in with the QR code. Best: stand inside the gym and press the button.</p>
      <Button variant="light" icon={LocateFixed} busy={finding} onClick={locate}>Use my location</Button>
      {problem && <p className="text-sm font-bold text-danger">{problem}</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Latitude" required inputMode="decimal" value={v.latitude} onChange={(e) => set({ ...v, latitude: e.target.value })} error={errors.latitude} />
        <Input label="Longitude" required inputMode="decimal" value={v.longitude} onChange={(e) => set({ ...v, longitude: e.target.value })} error={errors.longitude} />
        <Input label="Check-in distance (m)" required inputMode="numeric" value={v.radius} onChange={(e) => set({ ...v, radius: e.target.value })} error={errors.checkInRadiusM} hint="50 to 500" />
      </div>
      {known && <a className="inline-block text-sm font-bold underline" target="_blank" rel="noreferrer noopener" href={`https://www.google.com/maps?q=${lat},${lng}`}>Check on Google Maps</a>}
    </div>
  )
}

const DAY: Record<Weekday, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }

/** Opening hours: a day with no periods is closed. */
export function TimingsEditor({ v, set, error }: { v: Timings; set: (v: Timings) => void; error?: string }) {
  const put = (d: Weekday, list: [string, string][]) => { const next = { ...v }; if (list.length) next[d] = list; else delete next[d]; set(next) }
  const first = WEEKDAYS.find((d) => v[d]?.length)
  return (
    <div className="space-y-2">
      {WEEKDAYS.map((d) => {
        const list = v[d] ?? []
        return (
          <div key={d} className="flex min-h-14 flex-wrap items-center gap-3 rounded-2xl bg-app px-4 py-2">
            <span className="w-28 font-bold">{DAY[d]}</span>
            <button type="button" role="switch" aria-checked={list.length > 0} aria-label={`${DAY[d]} open`} onClick={() => put(d, list.length ? [] : [['06:00', '22:00']])} className="flex w-24 items-center gap-2 text-sm font-bold">
              <span className={`flex h-6 w-10 shrink-0 rounded-full p-0.5 transition ${list.length ? 'justify-end bg-ink' : 'justify-start bg-line'}`}><span className="size-5 rounded-full bg-white" /></span>{list.length ? 'Open' : 'Closed'}
            </button>
            <div className="flex flex-1 flex-wrap items-center gap-2">
              {list.map(([a, b], i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1">
                  <input type="time" aria-label={`${DAY[d]} opens`} value={a} onChange={(e) => put(d, list.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} className="rounded-full bg-app px-2 py-1 tabular" />
                  –
                  <input type="time" aria-label={`${DAY[d]} closes`} value={b} onChange={(e) => put(d, list.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} className="rounded-full bg-app px-2 py-1 tabular" />
                  <button type="button" aria-label="Remove period" onClick={() => put(d, list.filter((_, j) => j !== i))} className="grid size-7 place-items-center rounded-full hover:bg-app"><X size={14} /></button>
                </span>
              ))}
              {list.length > 0 && list.length < 4 && <IconButton icon={Plus} label="Add a period, like an evening shift" onClick={() => put(d, [...list, [list.at(-1)?.[1] ?? '17:00', '22:00']])} />}
            </div>
          </div>
        )
      })}
      {error && <p className="text-sm font-bold text-danger">{error}</p>}
      {first && <Button variant="ghost" sm icon={Copy} onClick={() => set(Object.fromEntries(WEEKDAYS.map((d) => [d, v[first]])) as Timings)}>Same hours as {DAY[first]} every day</Button>}
    </div>
  )
}

export function checkTimings(t: Timings): string | undefined {
  for (const d of WEEKDAYS) {
    const list = [...(t[d] ?? [])].sort((a, b) => a[0].localeCompare(b[0]))
    for (const [i, [a, b]] of list.entries()) {
      if (!a || !b || a >= b) return `${DAY[d]}: each period must close after it opens.`
      const prev = list[i - 1]
      if (prev && prev[1] > a) return `${DAY[d]}: periods overlap.`
    }
  }
}
