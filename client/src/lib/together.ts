import type { Buddy, Challenge } from '../api/types.ts'

/** What the QR code of a buddy code holds. Opening it with the phone camera opens the app on the right screen. */
export const buddyLink = (code: string) => `calfit://buddies?code=${code}`

/** The 6 digits from typed text, a scanned link, or a code with spaces. */
export function buddyCodeFrom(text: string): string | null {
  const fromLink = /[?&]code=(\d{6})(?:\D|$)/.exec(text)
  if (fromLink?.[1]) return fromLink[1]
  const digits = text.replace(/[\s-]/g, '')
  return /^\d{6}$/.test(digits) ? digits : null
}

export function buddyLine(b: Buddy, partner: string): string {
  if (b.meToday && b.partnerToday) return 'You both checked in today'
  if (b.meToday) return `Waiting for ${partner} to check in`
  if (b.partnerToday) return `${partner} checked in. Your turn!`
  if (b.endsToday) return 'Ends tonight. Both of you check in today'
  if (b.current === 0) return 'Check in on the same day to start'
  return 'Check in today to keep it going'
}

export function challengeLine(c: Challenge, partner: string): string {
  switch (c.status) {
    case 'PENDING': return c.mine ? `Waiting for ${partner} to answer` : `${partner} challenged you`
    case 'ACTIVE': return c.daysLeft === 1 ? 'Last day' : `${c.daysLeft ?? c.days} days left`
    case 'DONE': return c.result === 'WON' ? 'You won' : c.result === 'LOST' ? `${partner} won` : 'A draw'
    case 'DECLINED': return 'Declined'
    case 'CANCELLED': return 'Cancelled'
  }
}
