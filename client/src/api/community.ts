import { useQuery, useQueryClient } from '@tanstack/react-query'

import { request } from './client'
import { useWrite } from './query'
import type { CommunityMember, CommunityMessage, CommunityPage, GroupChallenge } from './types'

const id = (s: string) => encodeURIComponent(s)
export const communityKey = (gymId: string) => ['community', gymId]
const membersKey = (gymId: string) => ['community', gymId, 'members']
export const gymChatKey = (gymId: string) => ['community', gymId, 'chat']
export const groupChallengesKey = ['group-challenges']
const groupChallengeKey = (challengeId: string) => ['group-challenge', challengeId]

/** Asked for again every few seconds while the chat is on the screen. */
const CHAT_MS = 5_000

export const useCommunity = (gymId: string | undefined) =>
  useQuery({ queryKey: communityKey(gymId ?? ''), queryFn: ({ signal }) => request<CommunityPage>(`/gyms/${id(gymId!)}/community`, { signal }), enabled: !!gymId })
export const useCommunityMembers = (gymId: string | undefined, enabled: boolean) =>
  useQuery({ queryKey: membersKey(gymId ?? ''), queryFn: ({ signal }) => request<{ items: CommunityMember[]; total: number }>(`/gyms/${id(gymId!)}/community/members`, { signal }), enabled: !!gymId && enabled })
export const useGymChat = (gymId: string | undefined, watching: boolean) =>
  useQuery({
    queryKey: gymChatKey(gymId ?? ''),
    queryFn: ({ signal }) => request<{ items: CommunityMessage[]; hasMore: boolean }>(`/gyms/${id(gymId!)}/community/messages`, { signal }),
    enabled: !!gymId,
    refetchInterval: watching ? CHAT_MS : false,
    staleTime: 0,
  })

export function useSayInGym(gymId: string, onDone?: () => void) {
  const client = useQueryClient()
  return useWrite<string, CommunityMessage>({
    run: (text) => request(`/gyms/${id(gymId)}/community/messages`, { method: 'POST', body: { text } }),
    onDone: (m) => {
      client.setQueryData<{ items: CommunityMessage[]; hasMore: boolean }>(gymChatKey(gymId), (page) => (page ? { ...page, items: [...page.items.filter((x) => x.messageId !== m.messageId), m] } : page))
      onDone?.()
    },
  })
}
export const readGymChat = (gymId: string) => request(`/gyms/${id(gymId)}/community/read`, { method: 'POST' })
export const useRemoveGymMessage = (gymId: string) =>
  useWrite<string, void>({ run: (messageId) => request(`/gyms/${id(gymId)}/community/messages/${id(messageId)}`, { method: 'DELETE' }), refresh: [gymChatKey(gymId)] })
export const useReportGymMessage = (gymId: string, onDone?: () => void) =>
  useWrite<string, unknown>({ run: (messageId) => request(`/gyms/${id(gymId)}/community/messages/${id(messageId)}/report`, { method: 'POST' }), refresh: [gymChatKey(gymId)], onDone })
export const useSetGymChat = (gymId: string, onDone?: (allowed: boolean) => void) =>
  useWrite<boolean, { allowed: boolean }>({ run: (allowed) => request(`/gyms/${id(gymId)}/community/chat`, { method: 'PUT', body: { allowed } }), refresh: [communityKey(gymId), gymChatKey(gymId)], onDone: (r) => onDone?.(r.allowed) })

export const useGroupChallenges = (gymId?: string) =>
  useQuery({ queryKey: [...groupChallengesKey, gymId ?? 'all'], queryFn: ({ signal }) => request<{ items: GroupChallenge[] }>('/users/me/group-challenges', { query: gymId ? { gymId } : {}, signal }) })
export const useGroupChallenge = (challengeId: string) =>
  useQuery({ queryKey: groupChallengeKey(challengeId), queryFn: ({ signal }) => request<GroupChallenge>(`/group-challenges/${id(challengeId)}`, { signal }) })

export type NewGroupChallenge = { scope: 'GYM' | 'FRIENDS'; gymId?: string; kind: 'CHECK_INS' | 'LIFT'; goal?: number; exercise?: string; days: 7 | 14 | 30 }
export const useCreateGroupChallenge = (onDone: (c: GroupChallenge) => void) =>
  useWrite<NewGroupChallenge, GroupChallenge>({ run: (body) => request('/users/me/group-challenges', { method: 'POST', body }), refresh: [groupChallengesKey, ['community']], onDone })
export const useJoinGroupChallenge = (challengeId: string) =>
  useWrite<boolean, unknown>({
    run: (join) => request(`/group-challenges/${id(challengeId)}/join`, { method: join ? 'POST' : 'DELETE' }),
    refresh: [groupChallengesKey, groupChallengeKey(challengeId)],
  })
export const useDeleteGroupChallenge = (challengeId: string, onDone: () => void) =>
  useWrite<void, void>({ run: () => request(`/group-challenges/${id(challengeId)}`, { method: 'DELETE' }), refresh: [groupChallengesKey, ['community']], onDone })
