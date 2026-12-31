import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, usePages, useWrite, type BodyOf } from './query'
import type { AssignedMember, DietTemplate, GroupMember, MyPlan, MyPlanDetail, PlanAssignment, PlanKind, PlansSent, TemplateSummary, Trainer, TrainerAssignment, TrainerGroup, WorkoutTemplate } from './types'

type Fail = { onFail?: (e: unknown) => boolean | void }

// Trainers

const trainersKey = (gymId: string) => ['gym', gymId, 'trainers']
export const useTrainers = (gymId: string, status?: Trainer['status']) =>
  usePages<Trainer>([...trainersKey(gymId), 'list'], gymPath(gymId, '/trainers'), status ? { status } : {})
export const useInviteTrainer = (gymId: string, { onDone, onFail }: Fail & { onDone: (t: Trainer) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/trainers', 'post'>, Trainer>({ gymId, run: (body) => request(gymPath(gymId, '/trainers'), { method: 'POST', body }), refresh: [trainersKey(gymId)], onDone, onFail })
export const useRemoveTrainer = (gymId: string, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (id) => request(gymPath(gymId, `/trainers/${id}`), { method: 'DELETE' }), refresh: [trainersKey(gymId), ['gym', gymId, 'dashboard']], onDone })
/** `trainerId` is "me" for a trainer. */
export const useTrainerMembers = (gymId: string, trainerId: string) =>
  usePages<AssignedMember>([...trainersKey(gymId), trainerId, 'members'], gymPath(gymId, `/trainers/${trainerId}/members`))
export const useAssignMember = (gymId: string, trainerId: string, onDone: () => void) =>
  useWrite<string, TrainerAssignment>({ gymId, run: (memberId) => request(gymPath(gymId, `/trainers/${trainerId}/members/${memberId}`), { method: 'PUT' }), refresh: [trainersKey(gymId)], onDone })
export const useUnassignMember = (gymId: string, trainerId: string, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (memberId) => request(gymPath(gymId, `/trainers/${trainerId}/members/${memberId}`), { method: 'DELETE' }), refresh: [trainersKey(gymId)], onDone })

/** Emails an invitation again. Only for a trainer still INVITED. */
export const useResendInvite = (gymId: string, onDone: (r: { sent: boolean }) => void) =>
  useWrite<string, { sent: boolean }>({ gymId, run: (id) => request(gymPath(gymId, `/trainers/${id}/resend`), { method: 'POST' }), onDone })

// Trainer groups: many members given to one trainer at once

const groupsKey = (gymId: string) => ['gym', gymId, 'trainer-groups']
const groupPath = (gymId: string, groupId: string, rest = '') => gymPath(gymId, `/trainer-groups/${groupId}${rest}`)
/** A group changes who each trainer sees, so trainer lists load again too. */
const groupsChanged = (gymId: string) => [groupsKey(gymId), trainersKey(gymId)]
export interface GroupInput { name?: string; trainerId?: string | null }
export const useTrainerGroups = (gymId: string) =>
  useQuery({ queryKey: groupsKey(gymId), queryFn: ({ signal }) => request<{ items: TrainerGroup[] }>(gymPath(gymId, '/trainer-groups'), { signal }), enabled: !!gymId })
export const useGroupMembers = (gymId: string, groupId: string) => usePages<GroupMember>([...groupsKey(gymId), groupId, 'members'], groupPath(gymId, groupId, '/members'))
export const useCreateGroup = (gymId: string, { onDone, onFail }: Fail & { onDone: (g: TrainerGroup) => void }) =>
  useWrite<{ name: string; trainerId: string | null }, TrainerGroup>({ gymId, run: (body) => request(gymPath(gymId, '/trainer-groups'), { method: 'POST', body }), refresh: groupsChanged(gymId), onDone, onFail })
export const useUpdateGroup = (gymId: string, groupId: string, onDone: (g: TrainerGroup) => void) =>
  useWrite<GroupInput, TrainerGroup>({ gymId, run: (body) => request(groupPath(gymId, groupId), { method: 'PATCH', body }), refresh: groupsChanged(gymId), onDone })
export const useDeleteGroup = (gymId: string, groupId: string, onDone: () => void) =>
  useWrite<void, void>({ gymId, run: () => request(groupPath(gymId, groupId), { method: 'DELETE' }), refresh: groupsChanged(gymId), onDone })
export const useAddToGroup = (gymId: string, groupId: string, onDone: (r: { added: number }) => void) =>
  useWrite<string, { added: number }>({ gymId, run: (memberId) => request(groupPath(gymId, groupId, '/members'), { method: 'PUT', body: { memberIds: [memberId] } }), refresh: groupsChanged(gymId), onDone })
export const useTakeOutOfGroup = (gymId: string, groupId: string, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (memberId) => request(groupPath(gymId, groupId, `/members/${memberId}`), { method: 'DELETE' }), refresh: groupsChanged(gymId), onDone })

// Templates

export type WorkoutInput = BodyOf<'/api/v1/gyms/{gymId}/workout-templates', 'post'>
export type DietInput = BodyOf<'/api/v1/gyms/{gymId}/diet-templates', 'post'>
export interface TemplateOf { WORKOUT: WorkoutTemplate; DIET: DietTemplate }
export interface TemplateInputOf { WORKOUT: WorkoutInput; DIET: DietInput }

const templatePath = (gymId: string, kind: PlanKind, id = '') => gymPath(gymId, `/${kind === 'WORKOUT' ? 'workout' : 'diet'}-templates${id && `/${id}`}`)
const templatesKey = (gymId: string, kind: PlanKind) => ['gym', gymId, 'templates', kind]
export const useTemplates = (gymId: string, kind: PlanKind) => usePages<TemplateSummary>([...templatesKey(gymId, kind), 'list'], templatePath(gymId, kind))
export const useTemplate = <K extends PlanKind>(gymId: string, kind: K, id: string | undefined) =>
  useQuery({ queryKey: [...templatesKey(gymId, kind), id], queryFn: ({ signal }) => request<TemplateOf[K]>(templatePath(gymId, kind, id), { signal }), enabled: !!id })
/** Creates a template, or replaces the one with `id`. */
export const useSaveTemplate = <K extends PlanKind>(gymId: string, kind: K, id: string | undefined, { onDone, onFail }: Fail & { onDone: (t: TemplateOf[K]) => void }) =>
  useWrite<TemplateInputOf[K], TemplateOf[K]>({ gymId, run: (body) => request(templatePath(gymId, kind, id), { method: id ? 'PUT' : 'POST', body }), refresh: [templatesKey(gymId, kind)], onDone, onFail })
export const useDeleteTemplate = (gymId: string, kind: PlanKind, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (id) => request(templatePath(gymId, kind, id), { method: 'DELETE' }), refresh: [[...templatesKey(gymId, kind), 'list']], onDone })

// Plans sent to members

const sentKey = (gymId: string, memberId: string) => ['gym', gymId, 'sent-plans', memberId]
export const useMemberPlans = (gymId: string, memberId: string) => usePages<PlanAssignment>(sentKey(gymId, memberId), gymPath(gymId, `/members/${memberId}/plans`))
export const useSendPlans = (gymId: string, memberId: string, { onDone, onFail }: Fail & { onDone: (r: PlansSent) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/members/{memberId}/plans', 'post'>, PlansSent>({
    gymId, run: (body) => request(gymPath(gymId, `/members/${memberId}/plans`), { method: 'POST', body }), refresh: [sentKey(gymId, memberId), ['gym', gymId, 'dashboard']], onDone, onFail,
  })
export const useArchivePlan = (gymId: string, memberId: string, onDone: () => void) =>
  useWrite<string, PlanAssignment>({ gymId, run: (id) => request(gymPath(gymId, `/plan-assignments/${id}/archive`), { method: 'POST' }), refresh: [sentKey(gymId, memberId), ['gym', gymId, 'dashboard']], onDone })

export const useMyPlans = (status: 'ACTIVE' | 'ARCHIVED') => usePages<MyPlan>(['me-plans'], '/users/me/plans', { status })
export const useMyPlan = (id: string) => useQuery({ queryKey: ['me-plans', id], queryFn: ({ signal }) => request<MyPlanDetail>(`/users/me/plans/${id}`, { signal }) })
