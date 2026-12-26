import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, queryClient, usePages, useWrite, type BodyOf } from './query'
import type { AppNotification, Broadcast, NotificationSettings, PushTest } from './types'

type Fail = { onFail?: (e: unknown) => boolean | void }

const key = (gymId: string) => ['gym', gymId, 'broadcasts']
export const useBroadcasts = (gymId: string, pinned: boolean) => usePages<Broadcast>(key(gymId), gymPath(gymId, '/broadcasts'), { pinned: String(pinned) })
export const useSendBroadcast = (gymId: string, { onDone, onFail }: Fail & { onDone: (b: Broadcast) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/broadcasts', 'post'>, Broadcast>({ gymId, run: (body) => request(gymPath(gymId, '/broadcasts'), { method: 'POST', body }), refresh: [key(gymId)], onDone, onFail })
export const useUnpinBroadcast = (gymId: string, onDone: () => void) =>
  useWrite<string, Broadcast>({ gymId, run: (id) => request(gymPath(gymId, `/broadcasts/${id}/unpin`), { method: 'POST' }), refresh: [key(gymId)], onDone })
export const useDeleteBroadcast = (gymId: string, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (id) => request(gymPath(gymId, `/broadcasts/${id}`), { method: 'DELETE' }), refresh: [key(gymId)], onDone })

const inbox = ['me-notifications']
export const useNotifications = () => usePages<AppNotification>(inbox, '/users/me/notifications')
/** From the gym's owner and trainers (and later the CALFIT team): the bell. Everything else is activity in the inbox. */
export const STAFF_TYPES = new Set(['BROADCAST', 'NEW_PLAN', 'LIFT_REVIEWED', 'JOIN_APPROVED', 'TRAINER_INVITE', 'TRIAL_ENDING'])
export const useMarkRead = () => useWrite<string, { updated: boolean }>({ run: (id) => request(`/users/me/notifications/${id}/read`, { method: 'PATCH' }), refresh: [inbox], onFail: () => true })

export const registerDevice = (token: string, platform: 'ios' | 'android') => request('/users/me/device-tokens', { method: 'POST', body: { token, platform, channels: true } })
export const removeDevice = (token: string) => request('/users/me/device-tokens', { method: 'DELETE', body: { token }, timeoutMs: 6000 })

const settings = ['me-notification-settings']
export const useNotificationSettings = () => useQuery({ queryKey: settings, queryFn: ({ signal }) => request<NotificationSettings>('/users/me/notification-settings', { signal }) })
export const useSetNotifications = () =>
  useWrite<Partial<NotificationSettings>, NotificationSettings>({ run: (body) => request('/users/me/notification-settings', { method: 'PATCH', body }), onDone: (r) => queryClient.setQueryData(settings, r) })
export const useTestPush = (onDone: (r: PushTest) => void) =>
  useWrite<void, PushTest>({ run: () => request('/users/me/notification-settings/test', { method: 'POST', timeoutMs: 20_000 }), onDone })
