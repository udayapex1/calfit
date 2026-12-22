import { useEffect, useState } from 'react'
import { useStore } from './store'

export const num = (n: number) => Math.round(n).toLocaleString('en-US')

// weights are stored in kg and converted only for display
export function useUnits() {
  const unit = useStore().s.settings.units
  const k = unit === 'lb' ? 2.20462 : 1
  return {
    unit,
    w: (kg: number) => `${num(kg * k)} ${unit}`,
    show: (kg: number) => Math.round(kg * k * 2) / 2,
    toKg: (v: number) => v / k,
  }
}

export function useRoute() {
  const read = () => window.location.hash.slice(1) || '/'
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
export const go = (path: string) => { window.location.hash = path }

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}
export const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
