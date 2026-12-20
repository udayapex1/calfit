import type { LiftSet, LiftStatus } from '../api/types.ts'
import { todayIST } from './dates.ts'

export interface DraftSet { kg: string; reps: string }
/** `key` is null for an exercise the person named. */
export interface DraftExercise { key: string | null; name: string; sets: DraftSet[] }
export interface Draft { id: string; day: string; title: string; exercises: DraftExercise[] }

/** Random, not secret: the server uses it to save a workout once when a request is repeated. */
export const newId = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16))
export const emptyDraft = (): Draft => ({ id: newId(), day: todayIST(), title: '', exercises: [] })

/** "82.5" or "82,5". Empty is a bodyweight set. Null when it cannot be a weight. */
export function parseKg(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (t === '') return 0
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n <= 1000 ? n : null
}
export function parseReps(text: string): number | null {
  const t = text.trim()
  return /^\d{1,3}$/.test(t) && Number(t) >= 1 && Number(t) <= 100 ? Number(t) : null
}

/** The sets that can be saved. A row with neither number is an unused row and is left out. */
export function readSets(sets: DraftSet[]): { sets: LiftSet[]; bad: number[] } {
  const out: LiftSet[] = [], bad: number[] = []
  sets.forEach((s, i) => {
    if (!s.kg.trim() && !s.reps.trim()) return
    const weightKg = parseKg(s.kg), reps = parseReps(s.reps)
    if (weightKg === null || reps === null) bad.push(i)
    else out.push({ reps, weightKg })
  })
  return { sets: out, bad }
}

export const volume = (sets: LiftSet[]) => sets.reduce((sum, s) => sum + s.reps * Math.round(s.weightKg * 100), 0) / 100

/** 1234567.5 to "12,34,568 kg" (Indian grouping); small numbers keep their decimals. */
export function kg(n: number) {
  if (n < 1000) return `${Number(n.toFixed(2))} kg`
  const whole = String(Math.round(n))
  return `${whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')},${whole.slice(-3)} kg`
}
/** For small boxes: 950, 12.5k, 1.2L. */
export function kgShort(n: number) {
  const trim = (x: number) => x.toFixed(1).replace(/\.0$/, '')
  return n >= 99_950 ? `${trim(n / 100_000)}L` : n >= 1000 ? `${trim(n / 1000)}k` : String(Math.round(n))
}
/** "82.5 kg × 5", and "12 reps" without weight. */
export const setText = (s: LiftSet) => (s.weightKg > 0 ? `${kg(s.weightKg)} × ${s.reps}` : `${s.reps} reps`)

export const STATUS_TEXT: Record<LiftStatus, string> = { SELF_REPORTED: 'Self-reported', PENDING: 'Waiting for your gym', VERIFIED: 'Verified', REJECTED: 'Not verified' }
