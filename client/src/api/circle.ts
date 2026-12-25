import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { useWrite } from './query'
import type { Circles } from './types'

export const circleKey = ['me-circle']
const id = (s: string) => encodeURIComponent(s)

/** My circle of homies, the invites both ways, and the circles I am in. */
export const useCircles = (enabled = true) => useQuery({ queryKey: circleKey, queryFn: ({ signal }) => request<Circles>('/users/me/circle', { signal }), enabled })
export const useInviteHomie = (onDone?: () => void) =>
  useWrite<string, { status: 'PENDING'; inviteId: string }>({ run: (userId) => request('/users/me/circle/invites', { method: 'POST', body: { userId } }), refresh: [circleKey], onDone })
export const useAnswerCircle = (onDone?: (accept: boolean) => void) =>
  useWrite<{ inviteId: string; accept: boolean }, unknown>({ run: ({ inviteId, accept }) => request(`/users/me/circle/invites/${id(inviteId)}`, { method: 'POST', body: { accept } }), refresh: [circleKey], onDone: (_, v) => onDone?.(v.accept) })
export const useCancelCircleInvite = () =>
  useWrite<string, void>({ run: (inviteId) => request(`/users/me/circle/invites/${id(inviteId)}`, { method: 'DELETE' }), refresh: [circleKey] })
export const useRemoveHomie = (onDone?: () => void) =>
  useWrite<string, void>({ run: (userId) => request(`/users/me/circle/members/${id(userId)}`, { method: 'DELETE' }), refresh: [circleKey], onDone })
export const useLeaveCircle = (onDone?: () => void) =>
  useWrite<string, void>({ run: (ownerId) => request(`/users/me/circle/memberships/${id(ownerId)}`, { method: 'DELETE' }), refresh: [circleKey], onDone })
export const usePoke = (onDone?: (again: boolean) => void) =>
  useWrite<string, { poked: true; again: boolean }>({ run: (userId) => request('/users/me/circle/pokes', { method: 'POST', body: { userId } }), refresh: [circleKey], onDone: (r) => onDone?.(r.again) })
