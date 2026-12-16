import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, usePages, useWrite, type BodyOf } from './query'
import type { ImportDetail, ImportPreview, ImportResult, ImportSummary, Member, MemberDetail, MemberSummary } from './types'

type Fail = { onFail?: (e: unknown) => boolean | void }
export interface MemberFilter { status?: string; q?: string; sort?: 'name' | 'joinDate' }

const changed = (gymId: string) => [['gym', gymId, 'members'], ['gym', gymId, 'dashboard']]

export const useMembers = (gymId: string, filter: MemberFilter = {}) => usePages<Member>(['gym', gymId, 'members', 'list'], gymPath(gymId, '/members'), { ...filter })
export const useMemberSummary = (gymId: string) =>
  useQuery({ queryKey: ['gym', gymId, 'members', 'summary'], queryFn: ({ signal }) => request<MemberSummary>(gymPath(gymId, '/members/summary'), { signal }) })
export const useMember = (gymId: string, memberId: string) =>
  useQuery({ queryKey: ['gym', gymId, 'members', memberId], queryFn: ({ signal }) => request<MemberDetail>(gymPath(gymId, `/members/${memberId}`), { signal }) })
export const useAddMember = (gymId: string, { onDone, onFail }: Fail & { onDone: (m: MemberDetail) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/members', 'post'>, MemberDetail>({ gymId, run: (body) => request(gymPath(gymId, '/members'), { method: 'POST', body }), refresh: changed(gymId), onDone, onFail })
export const useRemoveMember = (gymId: string, onDone: () => void) =>
  useWrite<string, void>({ gymId, run: (id) => request(gymPath(gymId, `/members/${id}`), { method: 'DELETE' }), refresh: [...changed(gymId), ['gym', gymId, 'trainers']], onDone })

// CSV imports. The same file is sent twice: the server does not keep the preview.

export const fetchImportTemplate = (gymId: string) => request<string>(gymPath(gymId, '/member-imports/template'), { text: true })
export const usePreviewImport = (gymId: string, { onDone, onFail }: Fail & { onDone: (p: ImportPreview) => void }) =>
  useWrite<() => FormData, ImportPreview>({ run: (form) => request(gymPath(gymId, '/member-imports/preview'), { method: 'POST', body: form(), timeoutMs: 60_000 }), onDone, onFail })
export const useRunImport = (gymId: string, { onDone, onFail }: Fail & { onDone: (r: ImportResult) => void }) =>
  useWrite<() => FormData, ImportResult>({
    gymId,
    // Up to 1,000 rows, each in its own transaction.
    run: (form) => request(gymPath(gymId, '/member-imports'), { method: 'POST', body: form(), timeoutMs: 180_000 }),
    refresh: [...changed(gymId), ['gym', gymId, 'imports'], ['gym', gymId, 'fees']],
    onDone,
    onFail,
  })
export const useImports = (gymId: string) => usePages<ImportSummary>(['gym', gymId, 'imports', 'list'], gymPath(gymId, '/member-imports'))
export const useImport = (gymId: string, importId: string) =>
  useQuery({ queryKey: ['gym', gymId, 'imports', importId], queryFn: ({ signal }) => request<ImportDetail>(gymPath(gymId, `/member-imports/${importId}`), { signal }) })
