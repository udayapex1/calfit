import { request } from './client'
import { gymPath, usePages, useWrite, type BodyOf } from './query'
import type { AppNotification, Broadcast } from './types'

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
export const useMarkRead = () => useWrite<string, { updated: boolean }>({ run: (id) => request(`/users/me/notifications/${id}/read`, { method: 'PATCH' }), refresh: [inbox], onFail: () => true })

export const registerDevice = (token: string, platform: 'ios' | 'android') => request('/users/me/device-tokens', { method: 'POST', body: { token, platform } })
export const removeDevice = (token: string) => request('/users/me/device-tokens', { method: 'DELETE', body: { token }, timeoutMs: 6000 })
