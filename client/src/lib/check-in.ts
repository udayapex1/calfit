/** The server refuses a worse reading than this, at every gym. */
export const MAX_ACCURACY_M = 100

export interface QrPayload { gymId: string; token: string }

/** Reads calfit://check-in?gym=<id>&t=<token>. Returns null for any other QR code. */
export function parseCheckInQr(data: string): QrPayload | null {
  const m = /^calfit:\/\/check-in\/?\?(.+)$/i.exec(data.trim())
  if (!m) return null
  const q = new URLSearchParams(m[1])
  const gymId = q.get('gym')
  const token = q.get('t')
  return gymId && token && token.length <= 100 ? { gymId, token } : null
}

export interface Fix {
  latitude: number
  longitude: number
  accuracyM: number
  /** When it reached the app, by the clock of this phone. */
  at: number
  /** The phone says it measured this a while ago. */
  old: boolean
}

/**
 * Picks the reading to send. Indoors a phone often jumps between a good and a bad reading,
 * so the most accurate one of the last moments is better than the latest one.
 *
 * The first reading can be a cached position, so old ones wait. But satellite time and the clock of the phone can differ,
 * and then every reading looks old. A steady stream of them is live, whatever the clocks say.
 */
export function bestFix(fixes: Fix[], now: number, maxAgeMs = 30_000): Fix | null {
  const recent = fixes.filter((f) => now - f.at <= maxAgeMs && f.accuracyM > 0)
  const fresh = recent.filter((f) => !f.old)
  const usable = fresh.length ? fresh : recent.length >= 3 ? recent.slice(1) : []
  return usable.reduce<Fix | null>((best, f) => (!best || f.accuracyM < best.accuracyM ? f : best), null)
}
