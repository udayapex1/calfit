import { useQuery } from '@tanstack/react-query'

import { showStreak } from './check-ins'
import { request } from './client'
import { useWrite } from './query'
import type { Buddies, Buddy, BuddyCode, Challenge, Streak } from './types'

type Fail = { onFail?: (e: unknown) => boolean | void }
const buddiesKey = ['me-buddies']
const challengesKey = ['me-challenges']
const id = (s: string) => encodeURIComponent(s)

// Streak pause
export const usePause = (onDone: () => void) =>
  useWrite<number, Streak>({ run: (days) => request('/users/me/streak/pause', { method: 'POST', body: { days } }), refresh: [buddiesKey], onDone: (s) => { showStreak(s); onDone() } })
export const useEndPause = () =>
  useWrite<void, Streak>({ run: () => request('/users/me/streak/pause', { method: 'DELETE' }), refresh: [buddiesKey], onDone: showStreak })

// Streaks together
export const useBuddies = () => useQuery({ queryKey: buddiesKey, queryFn: ({ signal }) => request<Buddies>('/users/me/buddies', { signal }) })
export const useNewCode = () => useWrite<void, BuddyCode>({ run: () => request('/users/me/buddies/code', { method: 'POST' }), refresh: [buddiesKey] })
export const useJoinCode = ({ onDone, onFail }: Fail & { onDone: (b: Buddy) => void }) =>
  useWrite<string, Buddy>({ run: (code) => request('/users/me/buddies/join', { method: 'POST', body: { code } }), refresh: [buddiesKey], onDone, onFail })
export const useInviteBuddy = (onDone: () => void) =>
  useWrite<string, unknown>({ run: (userId) => request('/users/me/buddies/invites', { method: 'POST', body: { userId } }), refresh: [buddiesKey], onDone })
export const useAnswerBuddy = (onDone?: (accept: boolean) => void) =>
  useWrite<{ inviteId: string; accept: boolean }, unknown>({ run: ({ inviteId, accept }) => request(`/users/me/buddies/invites/${id(inviteId)}`, { method: 'POST', body: { accept } }), refresh: [buddiesKey], onDone: (_, v) => onDone?.(v.accept) })
export const useCancelBuddyInvite = () =>
  useWrite<string, void>({ run: (inviteId) => request(`/users/me/buddies/invites/${id(inviteId)}`, { method: 'DELETE' }), refresh: [buddiesKey] })
export const useEndBuddy = (onDone: () => void) =>
  useWrite<string, void>({ run: (buddyId) => request(`/users/me/buddies/${id(buddyId)}`, { method: 'DELETE' }), refresh: [buddiesKey], onDone })

// Challenges
export interface NewChallenge { userId: string; kind: Challenge['kind']; exercise?: string; days: 3 | 7 | 14 }
export const useChallenges = () => useQuery({ queryKey: challengesKey, queryFn: ({ signal }) => request<{ items: Challenge[] }>('/users/me/challenges', { signal }) })
export const useCreateChallenge = (onDone: (c: Challenge) => void) =>
  useWrite<NewChallenge, Challenge>({ run: (body) => request('/users/me/challenges', { method: 'POST', body }), refresh: [challengesKey], onDone })
export const useAnswerChallenge = () =>
  useWrite<{ challengeId: string; accept: boolean }, unknown>({ run: ({ challengeId, accept }) => request(`/users/me/challenges/${id(challengeId)}`, { method: 'POST', body: { accept } }), refresh: [challengesKey] })
export const useCancelChallenge = () =>
  useWrite<string, void>({ run: (challengeId) => request(`/users/me/challenges/${id(challengeId)}`, { method: 'DELETE' }), refresh: [challengesKey] })
