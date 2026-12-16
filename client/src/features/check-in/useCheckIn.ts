import * as Haptics from 'expo-haptics'
import { useCallback, useRef, useState } from 'react'
import { Platform } from 'react-native'

import { checkIn, fetchStreak, showStreak } from '@/api/check-ins'
import { errorText, hasCode, NetworkError } from '@/api/errors'
import type { CheckInResult, Me, Streak } from '@/api/types'
import { parseCheckInQr, type Fix, type QrPayload } from '@/lib/check-in'

/** What the person can do about a problem. */
export type Fixup = 'scan' | 'retry' | 'join' | 'close'
export type Phase =
  | { name: 'scan'; warning?: string }
  | { name: 'locating' }
  | { name: 'weak-gps' }
  | { name: 'sending' }
  | { name: 'done'; result: CheckInResult }
  | { name: 'already'; streak: Streak }
  | { name: 'failed'; title: string; text: string; fix: Fixup }

// A code works for 60 to 120 seconds. After this, scan again instead of sending an old one.
const TOKEN_FRESH_MS = 75_000
const LOCATE_MS = 15_000

const buzz = (ok: boolean) => { if (Platform.OS !== 'web') void Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => undefined) }

export function useCheckIn(me: Me, waitForFix: (maxMs: number) => Promise<Fix | null>) {
  const [phase, setPhase] = useState<Phase>({ name: 'scan' })
  const running = useRef(false)
  const last = useRef<{ qr: QrPayload; at: number } | null>(null)

  const run = useCallback(async () => {
    if (running.current || !last.current) return
    running.current = true
    const fail = (title: string, text: string, fix: Fixup) => { buzz(false); setPhase({ name: 'failed', title, text, fix }) }
    try {
      const { qr, at } = last.current
      const roles = me.gyms.filter((g) => g.gymId === qr.gymId && g.status === 'ACTIVE').map((g) => g.role)
      if (!roles.includes('MEMBER')) {
        return roles.includes('OWNER')
          ? fail('Join your own gym first', 'Owners check in as members. Join your gym with its code: it is approved at once.', 'join')
          : fail('Not your gym yet', 'You are not an active member of the gym this code belongs to.', 'join')
      }
      if (Date.now() - at > TOKEN_FRESH_MS) return setPhase({ name: 'scan', warning: 'That code is too old. Scan the one on the screen now.' })
      setPhase({ name: 'locating' })
      const fix = await waitForFix(LOCATE_MS)
      if (!fix) { buzz(false); return setPhase({ name: 'weak-gps' }) }

      setPhase({ name: 'sending' })
      const body = { token: qr.token, latitude: fix.latitude, longitude: fix.longitude, accuracyM: fix.accuracyM }
      for (let attempt = 1; ; attempt++) {
        try {
          const result = await checkIn(qr.gymId, body)
          buzz(true)
          return setPhase({ name: 'done', result })
        } catch (e) {
          if (hasCode(e, 'CHECKIN_RETRY') && attempt < 3) { await new Promise((r) => setTimeout(r, 400 * attempt)); continue }
          // No answer does not mean no check-in. The streak tells whether it was saved.
          if (hasCode(e, 'ALREADY_CHECKED_IN_TODAY') || e instanceof NetworkError) {
            const streak = await fetchStreak().catch(() => null)
            if (streak?.checkedInToday) { showStreak(streak); buzz(true); return setPhase({ name: 'already', streak }) }
          }
          if (hasCode(e, 'CHECKIN_TOKEN_EXPIRED')) return setPhase({ name: 'scan', warning: 'That code has just changed. Scan the new one.' })
          if (hasCode(e, 'CHECKIN_TOKEN_INVALID')) return fail('Code not accepted', errorText(e), 'scan')
          if (hasCode(e, 'CHECKIN_LOCATION_INACCURATE')) { buzz(false); return setPhase({ name: 'weak-gps' }) }
          if (hasCode(e, 'CHECKIN_TOO_FAR')) return fail('You are too far away', `${errorText(e)} If you are inside, move near a window and try again.`, 'retry')
          if (hasCode(e, 'GYM_SUSPENDED', 'ALREADY_CHECKED_IN_TODAY')) return fail('Check-in is not possible', errorText(e), 'close')
          if (hasCode(e, 'GYM_NOT_FOUND', 'MEMBERSHIP_NOT_FOUND')) return fail('Not your gym yet', 'You are not an active member of the gym this code belongs to.', 'join')
          return fail('Check-in did not go through', errorText(e), 'retry')
        }
      }
    } finally { running.current = false }
  }, [me, waitForFix])

  const scanned = useCallback((data: string) => {
    if (running.current) return
    const qr = parseCheckInQr(data)
    if (!qr) return setPhase((p) => (p.name === 'scan' && !p.warning ? { name: 'scan', warning: 'This is not a CALFIT check-in code. Scan the one on the front desk screen.' } : p))
    last.current = { qr, at: Date.now() }
    void run()
  }, [run])

  return { phase, scanned, retry: () => void run(), rescan: () => setPhase({ name: 'scan' }) }
}
