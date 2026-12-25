import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, queryClient, usePages, useWrite, type BodyOf } from './query'
import type { Attendance, AttendanceEntry, CheckInQr, CheckInResult, MyCheckIn, Streak, VoidResult } from './types'

const streakKey = ['me-streak'] as const
const historyKey = ['me-check-ins'] as const

export const fetchStreak = () => request<Streak>('/users/me/streak')
export const useStreak = () => useQuery({ queryKey: streakKey, queryFn: ({ signal }) => request<Streak>('/users/me/streak', { signal }) })
export const useMyCheckIns = () => usePages<MyCheckIn>(historyKey, '/users/me/check-ins')

export type CheckInInput = BodyOf<'/api/v1/gyms/{gymId}/check-ins', 'post'>
export async function checkIn(gymId: string, body: CheckInInput): Promise<CheckInResult> {
  const result = await request<CheckInResult>(gymPath(gymId, '/check-ins'), { method: 'POST', body })
  showStreak(result.streak)
  return result
}
/** Puts a streak the server just sent on screen and reloads the history behind it. */
export function showStreak(streak: Streak) {
  queryClient.setQueryData(streakKey, streak)
  void queryClient.invalidateQueries({ queryKey: historyKey })
  void queryClient.invalidateQueries({ queryKey: ['feed'] }) // the check-in or a badge may have been shared
  void queryClient.invalidateQueries({ queryKey: ['me-buddies'] }) // streaks together and challenges count it too
  void queryClient.invalidateQueries({ queryKey: ['me-circle'] }) // and the circles
  void queryClient.invalidateQueries({ queryKey: ['me-challenges'] })
}

/** Loads the next code when the server says so. The server clock decides, not the clock of this phone. */
export const useCheckInQr = (gymId: string) =>
  useQuery({
    queryKey: ['gym', gymId, 'qr'],
    queryFn: ({ signal }) => request<CheckInQr>(gymPath(gymId, '/check-in-qr'), { signal, timeoutMs: 10_000 }),
    refetchInterval: (q) => (q.state.status === 'error' ? 5000 : (q.state.data?.refreshAfterSeconds ?? 5) * 1000 + 300),
    refetchIntervalInBackground: false,
    staleTime: 0,
    gcTime: 0,
  })

export const useAttendance = (gymId: string, date: string) => usePages<AttendanceEntry, Attendance>(['gym', gymId, 'attendance'], gymPath(gymId, '/check-ins'), { date })
const changed = (gymId: string) => [['gym', gymId, 'attendance'], ['gym', gymId, 'dashboard']]
export const useMarkPresent = (gymId: string, onDone: (r: CheckInResult) => void) =>
  useWrite<string, CheckInResult>({ gymId, run: (memberId) => request(gymPath(gymId, `/members/${memberId}/check-ins`), { method: 'POST' }), refresh: changed(gymId), onDone })
export const useVoidCheckIn = (gymId: string, onDone: (r: VoidResult) => void) =>
  useWrite<{ checkInId: string; reason: string }, VoidResult>({
    gymId, run: ({ checkInId, reason }) => request(gymPath(gymId, `/check-ins/${checkInId}/void`), { method: 'POST', body: { reason } }), refresh: changed(gymId), onDone,
  })
