import { useQuery } from '@tanstack/react-query'
import { request } from '../api'
import { rupees } from '../lib'
import { Tag, type Tone } from '../ui'
import type { AuditEntry, PayMethod, PlanStatus } from './types'

export const PLAN: Record<PlanStatus, [label: string, tone: Tone]> = {
  TRIAL: ['Free trial', 'sun'],
  ACTIVE: ['Paid', 'mint'],
  GRACE: ['Grace', 'rose'],
  READ_ONLY: ['Read-only', 'sky'],
}
export const PlanTag = ({ status }: { status: PlanStatus | null | undefined }) =>
  status ? <Tag tone={PLAN[status][1]}>{PLAN[status][0]}</Tag> : <Tag>No plan</Tag>

export const DEMO = { NEW: 'New', CONTACTED: 'Contacted', CLOSED: 'Closed' } as const

export const METHOD: Record<PayMethod, string> = { UPI: 'UPI', BANK_TRANSFER: 'Bank transfer', CASH: 'Cash', CARD: 'Card', OTHER: 'Other' }

/** "12 Feb 2027" in IST. */
export const day = (instant: string | null | undefined) =>
  instant ? new Date(instant).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) : '—'

/** A sentence for one admin log entry. */
export function describe(e: AuditEntry): string {
  const m = e.metadata ?? {}
  const s = (k: string) => (typeof m[k] === 'string' ? (m[k] as string) : '')
  switch (e.action) {
    case 'subscription.payment_recorded':
      return `Recorded ${rupees(Number(m.amount ?? 0))} for ${m.months} ${m.months === 1 ? 'month' : 'months'} (${METHOD[s('method') as PayMethod] ?? s('method')}), paid until ${day(s('paidUntil'))}`
    case 'subscription.paid_online':
      return `Paid ${rupees(Number(m.amount ?? 0))} online for ${m.months} ${m.months === 1 ? 'month' : 'months'} (${METHOD[s('method') as PayMethod] ?? s('method')}), paid until ${day(s('paidUntil'))}`
    case 'subscription.admin_updated': {
      const from = PLAN[s('fromStatus') as PlanStatus]?.[0] ?? s('fromStatus')
      const to = PLAN[s('toStatus') as PlanStatus]?.[0] ?? s('toStatus')
      const trial = s('fromTrialEndsAt') !== s('toTrialEndsAt') ? `, trial ends ${day(s('toTrialEndsAt'))}` : ''
      return from === to ? `Changed the plan${trial}` : `Plan ${from} → ${to}${trial}`
    }
    case 'gym.admin_suspended': return `Suspended the gym: ${s('reason')}`
    case 'gym.admin_reactivated': return `Reactivated the gym: ${s('reason')}`
    case 'user.admin_suspended': return `Suspended a person: ${s('reason')}`
    case 'user.admin_reactivated': return `Reactivated a person: ${s('reason')}`
    case 'demo_request.updated': return `Demo request from ${s('gymName')}: ${DEMO[s('toStatus') as keyof typeof DEMO] ?? s('toStatus')}`
    default:
      if (e.action.startsWith('report.')) {
        const what = e.action.slice(7).replace('_', ' ')
        return `Report answered: ${what}${s('note') ? ` (${s('note')})` : ''}`
      }
      // Owner and trainer actions in a gym, e.g. "gym_member.approved" -> "Gym member approved".
      return e.action.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
  }
}

export const useAdmin = <T,>(key: unknown[], path: string, query?: Record<string, string | number | undefined>) =>
  useQuery({ queryKey: ['admin', ...key], queryFn: ({ signal }) => request<T>(path, { signal, query }) })
