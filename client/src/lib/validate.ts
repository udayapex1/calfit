import { ageOn, parseDayInput, todayIST } from './dates.ts'
import { oneLine, parseAmount, parseIntIn, toIndianPhone } from './format.ts'

/** A rule returns the problem, or undefined. Limits match the API docs. */
export type Rule = (value: string) => string | undefined

export const text = (label: string, min: number, max: number): Rule => (v) => {
  const n = oneLine(v).length
  if (n === 0 && min > 0) return `Enter ${label}.`
  if (n < min) return `Use at least ${min} characters.`
  if (n > max) return `Use at most ${max} characters.`
}
export const optional = (rule: Rule): Rule => (v) => (v.trim() ? rule(v) : undefined)
export const maxLength = (max: number): Rule => (v) => (v.trim().length > max ? `Use at most ${max} characters.` : undefined)
export const longText = (label: string, max: number): Rule => (v) => (v.trim() ? maxLength(max)(v) : `Enter ${label}.`)
export const phone: Rule = (v) => (toIndianPhone(v) ? undefined : 'Enter a 10-digit Indian mobile number.')
export const pincode: Rule = (v) => (/^\d{6}$/.test(v.trim()) ? undefined : 'A pincode has 6 digits.')
export const amount: Rule = (v) => (parseAmount(v) === null ? 'Enter an amount from ₹1 to ₹10,00,000.' : undefined)
export const whole = (min: number, max: number): Rule => (v) => (parseIntIn(v, min, max) === null ? `Enter a whole number from ${min} to ${max}.` : undefined)
export const grams: Rule = (v) => (/^\d{1,4}(\.\d)?$/.test(v.trim()) && Number(v) <= 1000 ? undefined : 'Enter grams from 0 to 1000.')
export const username: Rule = (v) => {
  const u = v.trim().toLowerCase()
  if (u.length < 3 || u.length > 30) return 'Use 3 to 30 characters.'
  if (!/^[a-z0-9_.]+$/.test(u)) return 'Use only letters, numbers, dots and underscores.'
  if (u.startsWith('.') || u.endsWith('.') || u.includes('..')) return 'Dots cannot be first, last or doubled.'
}
export const birthDate: Rule = (v) => {
  const day = parseDayInput(v)
  if (!day) return 'Enter the date as DD/MM/YYYY.'
  if (day > todayIST()) return 'The date cannot be in the future.'
  const age = ageOn(day)
  if (age < 10) return 'You must be at least 10 years old to use CALFIT.'
  if (age > 100) return 'Check the year.'
}
/** "10" or "8-12". */
export const reps: Rule = (v) => {
  const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(v.trim())
  if (!m || (m[2] && Number(m[1]) > Number(m[2]))) return 'Enter reps as 10 or 8-12.'
}
export const gymCode = (v: string) => v.replace(/[\s-]/g, '').toUpperCase()
export const isGymCode = (v: string) => /^[A-HJKMNP-Z2-9]{6}$/.test(gymCode(v))
