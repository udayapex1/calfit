import { useQuery } from '@tanstack/react-query'

import { request } from './client'
import { gymPath, queryClient, usePages, useWrite, type BodyOf } from './query'
import type { Fee, FeeDetail, FeePlan, MyFee, PaymentResult } from './types'

type Fail = { onFail?: (e: unknown) => boolean | void }
export interface FeeFilter { status?: string; memberId?: string; dueFrom?: string; dueTo?: string }
export type FeePlanInput = BodyOf<'/api/v1/gyms/{gymId}/plans', 'post'>

const plansKey = (gymId: string) => ['gym', gymId, 'fee-plans']
const feesKey = (gymId: string) => ['gym', gymId, 'fees']
const changed = (gymId: string) => [feesKey(gymId), ['gym', gymId, 'dashboard']]

export const useFeePlans = (gymId: string, includeInactive = false) =>
  useQuery({ queryKey: [...plansKey(gymId), includeInactive], queryFn: ({ signal }) => request<{ items: FeePlan[] }>(gymPath(gymId, '/plans'), { query: { includeInactive }, signal }), select: (d) => d.items })
export const useCreateFeePlan = (gymId: string, { onDone, onFail }: Fail & { onDone: () => void }) =>
  useWrite<FeePlanInput, FeePlan>({ gymId, run: (body) => request(gymPath(gymId, '/plans'), { method: 'POST', body }), refresh: [plansKey(gymId)], onDone, onFail })
export const useEditFeePlan = (gymId: string, { onDone, onFail }: Fail & { onDone: () => void }) =>
  useWrite<{ planId: string; change: BodyOf<'/api/v1/gyms/{gymId}/plans/{planId}', 'patch'> }, FeePlan>({
    gymId, run: ({ planId, change }) => request(gymPath(gymId, `/plans/${planId}`), { method: 'PATCH', body: change }), refresh: [plansKey(gymId), feesKey(gymId)], onDone, onFail,
  })

export const useFees = (gymId: string, filter: FeeFilter) => usePages<Fee>([...feesKey(gymId), 'list'], gymPath(gymId, '/fees'), { ...filter })
export const useFee = (gymId: string, feeId: string) =>
  useQuery({ queryKey: [...feesKey(gymId), feeId], queryFn: ({ signal }) => request<FeeDetail>(gymPath(gymId, `/fees/${feeId}`), { signal }) })
export const useGiveFee = (gymId: string, memberId: string, { onDone, onFail }: Fail & { onDone: (f: FeeDetail) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/members/{memberId}/fees', 'post'>, FeeDetail>({ gymId, run: (body) => request(gymPath(gymId, `/members/${memberId}/fees`), { method: 'POST', body }), refresh: changed(gymId), onDone, onFail })

const show = (gymId: string, fee: FeeDetail) => queryClient.setQueryData([...feesKey(gymId), fee.feeId], fee)
export const useRecordPayment = (gymId: string, feeId: string, { onDone, onFail }: Fail & { onDone: (r: PaymentResult) => void }) =>
  useWrite<BodyOf<'/api/v1/gyms/{gymId}/fees/{feeId}/payments', 'post'>, PaymentResult>({
    gymId, run: (body) => request(gymPath(gymId, `/fees/${feeId}/payments`), { method: 'POST', body }), refresh: changed(gymId), onDone: (r) => { show(gymId, r.fee); onDone(r) }, onFail,
  })
export const useReversePayment = (gymId: string, feeId: string, onDone: () => void) =>
  useWrite<{ paymentId: string; reason: string }, PaymentResult>({
    gymId, run: ({ paymentId, reason }) => request(gymPath(gymId, `/fees/${feeId}/payments/${paymentId}/reverse`), { method: 'POST', body: { reason } }), refresh: changed(gymId), onDone: (r) => { show(gymId, r.fee); onDone() },
  })
export const useWaiveFee = (gymId: string, feeId: string, onDone: () => void) =>
  useWrite<string, FeeDetail>({ gymId, run: (reason) => request(gymPath(gymId, `/fees/${feeId}/waive`), { method: 'POST', body: { reason } }), refresh: changed(gymId), onDone: (f) => { show(gymId, f); onDone() } })

/** The signed-in member's own fees in this gym. */
export const useMyFees = (gymId: string) =>
  useQuery({ queryKey: ['gym', gymId, 'my-fees'], queryFn: ({ signal }) => request<{ items: MyFee[] }>(gymPath(gymId, '/membership/fees'), { signal }), select: (d) => d.items })
