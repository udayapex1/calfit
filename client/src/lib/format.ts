/** 1234567.5 to "₹12,34,567.50" (Indian grouping). Whole rupees have no decimals. */
export function rupees(value: number) {
  const paise = Math.round(Math.abs(value) * 100)
  const whole = String(Math.floor(paise / 100))
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')
  const cents = paise % 100
  return `${value < 0 ? '-' : ''}₹${head ? `${head},` : ''}${whole.slice(-3)}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`
}

/** For chart labels: ₹950, ₹12.5k, ₹1.2L. */
export function rupeesShort(value: number) {
  const n = Math.abs(value)
  const trim = (x: number) => x.toFixed(1).replace(/\.0$/, '')
  const text = n >= 99_950 ? `${trim(n / 100_000)}L` : n >= 1000 ? `${trim(n / 1000)}k` : String(Math.round(n))
  return `${value < 0 ? '-' : ''}₹${text}`
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const initials = (name: string | null) => (name ?? '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
export const firstName = (name: string | null) => (name ?? '').trim().split(/\s+/)[0] || 'there'

/** Accepts what people type or paste and returns +91XXXXXXXXXX, or null. */
export function toIndianPhone(text: string): string | null {
  const m = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(text.replace(/[\s()-]/g, ''))
  return m ? `+91${m[1]}` : null
}
export const formatPhone = (phone: string) => phone.replace(/^(\+91)(\d{5})(\d{5})$/, '$1 $2 $3')

/** A money field: up to 2 decimals, 1 to 10,00,000. */
export function parseAmount(text: string): number | null {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text.trim())) return null
  const n = Number(text)
  return n >= 1 && n <= 1_000_000 ? n : null
}
export function parseIntIn(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null
  const n = Number(text)
  return n >= min && n <= max ? n : null
}
/** One-line text, cleaned the way the server does it. */
export const oneLine = (text: string) => text.trim().replace(/\s+/g, ' ')
