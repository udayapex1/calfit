import { useQueries, useQuery } from '@tanstack/react-query'

import { uploadPhoto, type PickedPhoto } from '@/features/photos/photo'

import { request } from './client'
import { gymPath, usePages, useWrite, type BodyOf } from './query'
import type { Accepted, Dashboard, Gym, GymPhoto, GymPreview, Holiday, Joined, JoinDecision, JoinRequest, QuietMember, QuietMembers, Trends } from './types'

export type GymInput = BodyOf<'/api/v1/gyms', 'post'>
export type GymChange = BodyOf<'/api/v1/gyms/{gymId}', 'patch'>
type Fail = { onFail?: (e: unknown) => boolean | void }

const gymOptions = (gymId: string) => ({ queryKey: ['gym', gymId, 'details'], queryFn: ({ signal }: { signal: AbortSignal }) => request<Gym>(gymPath(gymId), { signal }) })
export const useGym = (gymId: string) => useQuery({ ...gymOptions(gymId), enabled: !!gymId })

export const useCreateGym = ({ onDone, onFail }: Fail & { onDone: (g: Gym) => void }) =>
  useWrite<GymInput, Gym>({ run: (body) => request('/gyms', { method: 'POST', body }), refresh: [['me']], onDone, onFail })
export const useEditGym = (gymId: string, { onDone, onFail }: Fail & { onDone?: () => void } = {}) =>
  useWrite<GymChange, Gym>({ gymId, run: (body) => request(gymPath(gymId), { method: 'PATCH', body }), refresh: [['gym', gymId, 'details'], ['me']], onDone, onFail })

export const useGymPreview = (code: string, enabled: boolean) =>
  useQuery({ queryKey: ['gym-preview', code], queryFn: ({ signal }) => request<GymPreview>('/gyms/preview', { query: { code }, signal }), enabled, staleTime: 0 })
export const useJoinGym = ({ onDone, onFail }: Fail & { onDone: (j: Joined) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/join', 'post'>, Joined>({ run: (body) => request('/gyms/join', { method: 'POST', body }), refresh: [['me'], ['gym-preview']], onDone, onFail })
export const useAcceptMembership = (onDone: (a: Accepted) => void) =>
  useWrite<{ gymId: string; whatsappConsent: boolean }, Accepted>({
    run: ({ gymId, whatsappConsent }) => request(gymPath(gymId, '/membership/accept'), { method: 'POST', body: { whatsappConsent } }), refresh: [['me']], onDone,
  })
export const useAcceptTrainer = (onDone: (a: Accepted) => void) =>
  useWrite<string, Accepted>({ run: (gymId) => request(gymPath(gymId, '/trainer-invitation/accept'), { method: 'POST' }), refresh: [['me']], onDone })
export const useWhatsappConsent = (gymId: string, onDone: (on: boolean) => void) =>
  useWrite<boolean, { whatsappConsent: boolean }>({
    run: (whatsappConsent) => request(gymPath(gymId, '/membership/whatsapp-consent'), { method: 'PUT', body: { whatsappConsent } }), onDone: (r) => onDone(r.whatsappConsent),
  })

export const useJoinRequests = (gymId: string) => usePages<JoinRequest>(['gym', gymId, 'join-requests'], gymPath(gymId, '/join-requests'))
export const useDecideJoin = (gymId: string, onDone: (d: JoinDecision) => void) =>
  useWrite<{ memberId: string; approve: boolean }, JoinDecision>({
    gymId,
    run: ({ memberId, approve }) => request(gymPath(gymId, `/join-requests/${memberId}/${approve ? 'approve' : 'reject'}`), { method: 'POST' }),
    refresh: [['gym', gymId, 'join-requests'], ['gym', gymId, 'details'], ['gym', gymId, 'dashboard'], ['gym', gymId, 'members']],
    onDone,
  })

export const useDashboard = (gymId: string) =>
  useQuery({ queryKey: ['gym', gymId, 'dashboard', 'today'], queryFn: ({ signal }) => request<Dashboard>(gymPath(gymId, '/dashboard'), { signal }) })
export const useTrends = (gymId: string, months: 6 | 12) =>
  useQuery({ queryKey: ['gym', gymId, 'dashboard', 'trends', months], queryFn: ({ signal }) => request<Trends>(gymPath(gymId, '/dashboard/trends'), { query: { months }, signal }) })
export const useQuietMembers = (gymId: string, days: number) =>
  usePages<QuietMember, QuietMembers>(['gym', gymId, 'dashboard', 'quiet'], gymPath(gymId, '/dashboard/quiet-members'), { days })

const holidayOptions = (gymId: string, from: string) => ({
  queryKey: ['gym', gymId, 'holidays', from],
  queryFn: ({ signal }: { signal: AbortSignal }) => request<{ items: Holiday[] }>(gymPath(gymId, '/holidays'), { query: { from }, signal }),
})
export const useHolidays = (gymId: string, from: string) => useQuery({ ...holidayOptions(gymId, from), enabled: !!gymId })
/** Days on which every one of these gyms is closed. Only those excuse a missed day. */
export const useSharedHolidays = (gymIds: string[], from: string) =>
  useQueries({
    queries: gymIds.map((id) => holidayOptions(id, from)),
    combine: (results) => {
      const sets = results.map((r) => new Set(r.data?.items.map((h) => h.date)))
      return [...(sets[0] ?? [])].filter((d) => sets.every((s) => s.has(d)))
    },
  })
export const useAddHoliday = (gymId: string, { onDone, onFail }: Fail & { onDone: () => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/holidays', 'post'>, Holiday>({ gymId, run: (body) => request(gymPath(gymId, '/holidays'), { method: 'POST', body }), refresh: [['gym', gymId, 'holidays']], onDone, onFail })
export const useRemoveHoliday = (gymId: string, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (id) => request(gymPath(gymId, `/holidays/${id}`), { method: 'DELETE' }), refresh: [['gym', gymId, 'holidays']], onDone })

// Gym photos: the photo goes to the photo store first, then its proof to our server.
export const MAX_GYM_PHOTOS = 8
export const addGymPhoto = async (gymId: string, picked: PickedPhoto) => {
  const photo = await uploadPhoto(picked, 'GYM')
  return request<{ items: GymPhoto[] }>(gymPath(gymId, '/photos'), { method: 'POST', body: photo })
}
export const useAddGymPhoto = (gymId: string) =>
  useWrite<PickedPhoto, { items: GymPhoto[] }>({ gymId, run: (picked) => addGymPhoto(gymId, picked), refresh: [['gym', gymId, 'details']] })
export const useRemoveGymPhoto = (gymId: string) =>
  useWrite<string, { items: GymPhoto[] }>({ gymId, run: (photoId) => request(gymPath(gymId, `/photos/${encodeURIComponent(photoId)}`), { method: 'DELETE' }), refresh: [['gym', gymId, 'details']] })
