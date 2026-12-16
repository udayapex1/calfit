import { router } from 'expo-router'

import { useMe } from '@/api/auth'
import { useGym } from '@/api/gyms'
import type { Membership, Role } from '@/api/types'

import { resolveWorkspace, useWorkspace, type Workspace } from './workspace'

export const HOME = { OWNER: '/owner', TRAINER: '/trainer', MEMBER: '/member' } as const satisfies Record<Role, string>
export const ROLE_NAME: Record<Role, string> = { OWNER: 'Owner', TRAINER: 'Trainer', MEMBER: 'Member' }

/** The gym and role the person is working in, or null without an active gym. */
export function useCurrent(): Membership | null {
  const { data: me } = useMe()
  const selected = useWorkspace((s) => s.selected)
  return me ? resolveWorkspace(me, selected) : null
}
export const useGymId = () => useCurrent()?.gymId ?? ''

/** Opens the home of a gym and role and drops the screens behind it. */
export function openWorkspace(w: Workspace) {
  useWorkspace.getState().select({ gymId: w.gymId, role: w.role })
  if (router.canDismiss()) router.dismissAll()
  router.replace(HOME[w.role])
}

export interface Access { canWrite: boolean; state: 'OK' | 'GRACE' | 'TRIAL_ENDING' | 'READ_ONLY' | 'SUSPENDED'; daysLeft: number | null; reason: string }

/**
 * What the subscription allows in the current gym. Owners see the subscription itself.
 * Trainers only learn that a gym is read-only when a change is refused, which useWrite remembers.
 */
export function useAccess(): Access {
  const gymId = useGymId()
  const { data: gym } = useGym(gymId)
  const refused = useWorkspace((s) => !!s.readOnly[gymId])
  const sub = gym?.subscription
  if (gym?.status === 'SUSPENDED') return { canWrite: false, state: 'SUSPENDED', daysLeft: null, reason: 'This gym is suspended, so changes are off.' }
  if (sub?.status === 'READ_ONLY' || (refused && !sub)) return { canWrite: false, state: 'READ_ONLY', daysLeft: null, reason: 'This gym is read-only, so changes are off.' }
  if (sub?.status === 'GRACE') return { canWrite: true, state: 'GRACE', daysLeft: null, reason: '' }
  const daysLeft = sub?.status === 'TRIAL' ? sub.trialDaysLeft : null
  return { canWrite: true, state: daysLeft !== null && daysLeft <= 14 ? 'TRIAL_ENDING' : 'OK', daysLeft, reason: '' }
}
