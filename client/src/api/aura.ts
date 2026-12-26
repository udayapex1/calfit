import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { request } from './client'
import { queryClient, useWrite } from './query'
import type { AlertPrefs, AuraBoard, AuraBoardKind, AuraPeriod, AuraScope, AuraSettings } from './types'

export interface BoardQuery { gymId: string; board: AuraBoardKind; scope: AuraScope; period: AuraPeriod; exercise: string; longest: boolean; weightClass: boolean }

const boardKey = ['me-aura']
export const useAuraBoard = (q: BoardQuery) =>
  useQuery({
    queryKey: [...boardKey, q],
    queryFn: ({ signal }) => request<AuraBoard>('/users/me/aura', { query: { ...q, longest: String(q.longest), weightClass: String(q.weightClass) }, signal }),
    enabled: !!q.gymId,
    placeholderData: keepPreviousData,
  })

const settingsKey = ['me-aura-settings']
export const useAuraSettings = () => useQuery({ queryKey: settingsKey, queryFn: ({ signal }) => request<AuraSettings>('/users/me/aura-settings', { signal }) })
export const useSetAuraSettings = (onDone?: (s: AuraSettings) => void) =>
  useWrite<Partial<Omit<AuraSettings, 'weightClass'>>, AuraSettings>({
    run: (body) => request('/users/me/aura-settings', { method: 'PATCH', body }),
    refresh: [boardKey],
    onDone: (s) => { queryClient.setQueryData(settingsKey, s); onDone?.(s) },
  })

const alertsKey = ['me-alerts']
export const useAlerts = () => useQuery({ queryKey: alertsKey, queryFn: ({ signal }) => request<AlertPrefs>('/users/me/alerts', { signal }) })
export const useSetAlerts = () =>
  useWrite<Partial<AlertPrefs>, AlertPrefs>({ run: (body) => request('/users/me/alerts', { method: 'PUT', body }), onDone: (a) => queryClient.setQueryData(alertsKey, a) })
