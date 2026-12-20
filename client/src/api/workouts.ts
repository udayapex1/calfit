import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, usePages, useWrite, type BodyOf } from './query'
import type { ExerciseOption, Fitness, Leaderboard, Lift, LiftRequest, LiftReviewed, RecordHistory, Workout, WorkoutSaved } from './types'

export type WorkoutInput = BodyOf<'/api/v1/users/me/workouts', 'post'>

const fitnessKey = ['me-fitness'] as const
/** Everything that changes with a lift. */
const changed = (gymId: string) => [['me-fitness'], ['me-workouts'], ['me-records'], ['gym', gymId, 'leaderboard'], ['feed']]

export const useExercises = () => useQuery({ queryKey: ['exercises'], queryFn: ({ signal }) => request<{ items: ExerciseOption[] }>('/users/me/exercises', { signal }), staleTime: 24 * 3600_000 })
export const useFitness = () => useQuery({ queryKey: fitnessKey, queryFn: ({ signal }) => request<Fitness>('/users/me/fitness', { signal }) })
export const useRecord = (exercise: string) => useQuery({ queryKey: ['me-records', exercise], queryFn: ({ signal }) => request<RecordHistory>(`/users/me/records/${encodeURIComponent(exercise)}`, { signal }) })
export const useWorkouts = () => usePages<Workout>(['me-workouts', 'list'], '/users/me/workouts')
export const useWorkout = (id: string) => useQuery({ queryKey: ['me-workouts', id], queryFn: ({ signal }) => request<Workout>(`/users/me/workouts/${id}`, { signal }) })

export const useLogWorkout = (gymId: string, onDone: (r: WorkoutSaved) => void) =>
  useWrite<WorkoutInput, WorkoutSaved>({ run: (body) => request('/users/me/workouts', { method: 'POST', body }), refresh: changed(gymId), onDone })
export const useDeleteWorkout = (gymId: string, onDone: () => void) =>
  useWrite<string, void>({ run: (id) => request(`/users/me/workouts/${id}`, { method: 'DELETE' }), refresh: [['me-fitness'], ['me-workouts', 'list'], ['me-records'], ['gym', gymId, 'leaderboard'], ['feed']], onDone })
export const useAskVerification = (gymId: string, onDone: () => void) =>
  useWrite<string, Lift>({ run: (id) => request(`/users/me/lifts/${id}/request-verification`, { method: 'POST' }), refresh: changed(gymId), onDone })

export const useLeaderboard = (gymId: string, exercise: string, verified: boolean) =>
  useQuery({ queryKey: ['gym', gymId, 'leaderboard', exercise, verified], queryFn: ({ signal }) => request<Leaderboard>(gymPath(gymId, '/leaderboard'), { query: { exercise, verified: String(verified) }, signal }), enabled: !!gymId })

export const useLiftRequests = (gymId: string) => usePages<LiftRequest>(['gym', gymId, 'lift-requests'], gymPath(gymId, '/lift-requests'))
export const useReviewLift = (gymId: string, onDone: (approved: boolean) => void) =>
  useWrite<{ liftId: string; approve: boolean }, LiftReviewed>({
    gymId, run: ({ liftId, approve }) => request(gymPath(gymId, `/lift-requests/${liftId}/review`), { method: 'POST', body: { approve } }),
    refresh: [['gym', gymId, 'lift-requests'], ['gym', gymId, 'leaderboard']], onDone: (_, v) => onDone(v.approve),
  })
