import { useQuery } from '@tanstack/react-query'
import type { Gym } from '@shared/types.ts'
import { gymPath, request, useMe } from './api'
import { ownedGyms, useGymChoice } from './lib'

/** The gym being managed: the saved choice when the person still owns it, else their first gym. */
export function useGymId(): string {
  const { data: me } = useMe()
  const chosen = useGymChoice((s) => s.gymId)
  const gyms = ownedGyms(me)
  return gyms.find((g) => g.gymId === chosen)?.gymId ?? gyms[0]?.gymId ?? ''
}
export const gymKey = (gymId: string) => ['gym', gymId] as const
export const useGym = (gymId = useGymId()) =>
  useQuery({ queryKey: [...gymKey(gymId), 'details'], queryFn: ({ signal }) => request<Gym>(gymPath(gymId), { signal }), enabled: !!gymId })

/** Changes are refused while the gym is read-only or suspended; the page says so once, at the top. */
export function useWritable() {
  const { data } = useGym()
  if (!data) return { writable: true, why: null as string | null }
  if (data.status === 'SUSPENDED') return { writable: false, why: 'This gym is suspended. Changes are off. Contact support.' }
  if (data.subscription?.status === 'READ_ONLY') return { writable: false, why: 'This gym is read-only because the subscription is not active. Members can still check in.' }
  return { writable: true, why: null }
}
