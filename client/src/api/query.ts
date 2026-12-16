import NetInfo from '@react-native-community/netinfo'
import { focusManager, onlineManager, QueryClient, useInfiniteQuery, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { AppState, Platform } from 'react-native'

import { toastError } from '@/state/toast'
import { useWorkspace } from '@/state/workspace'

import { request } from './client'
import { ApiError, errorText, hasCode } from './errors'
import type { paths } from './openapi'
import type { Page } from './types'

type Verb = 'post' | 'put' | 'patch' | 'delete'
/** The JSON body of a route, from the generated OpenAPI types. */
export type BodyOf<P extends keyof paths, V extends Verb> = paths[P][V] extends { requestBody: { content: { 'application/json': infer B } } } ? B : never

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 10 * 60_000,
      // An answer from the API is final. Only a missing answer or a server fault is worth another try.
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status < 500),
    },
    mutations: { retry: false, networkMode: 'always' },
  },
})

if (Platform.OS !== 'web') {
  onlineManager.setEventListener((set) => NetInfo.addEventListener((s) => set(s.isConnected !== false)))
  AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'))
}

export const gymPath = (gymId: string, rest = '') => `/gyms/${gymId}${rest}`

/** A cursor-paged list. */
export function usePages<T, P extends Page<T> = Page<T>>(key: QueryKey, path: string, query: Record<string, string | number | undefined> = {}, enabled = true) {
  const result = useInfiniteQuery({
    queryKey: [...key, query],
    queryFn: ({ pageParam, signal }) => request<P>(path, { query: { ...query, cursor: pageParam }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  })
  return { ...result, items: result.data?.pages.flatMap((p) => p.items) ?? [], first: result.data?.pages[0] }
}
export type Paged<T> = Pick<ReturnType<typeof usePages<T>>, 'items' | 'error' | 'isPending' | 'isRefetching' | 'isFetchingNextPage' | 'hasNextPage' | 'refetch' | 'fetchNextPage'>

interface WriteOptions<V, R> {
  run: (input: V) => Promise<R>
  /** Lists and details to load again afterwards. */
  refresh?: QueryKey[]
  onDone?: (result: R, input: V) => void
  /** Return true when the screen showed the error itself. Otherwise it appears as a toast. */
  onFail?: (error: unknown) => boolean | void
  /** Set for changes inside a gym, to keep track of read-only gyms. */
  gymId?: string
}

/** Every change goes through here, so errors, read-only gyms and stale data are handled the same way. */
export function useWrite<V = void, R = unknown>({ run, refresh = [], onDone, onFail, gymId }: WriteOptions<V, R>) {
  const client = useQueryClient()
  const reload = () => { for (const queryKey of refresh) void client.invalidateQueries({ queryKey }) }
  return useMutation<R, unknown, V>({
    mutationFn: run,
    onSuccess: (result, input) => {
      if (gymId) useWorkspace.getState().setReadOnly(gymId, false)
      reload()
      onDone?.(result, input)
    },
    onError: (error) => {
      if (gymId && hasCode(error, 'GYM_READ_ONLY')) {
        useWorkspace.getState().setReadOnly(gymId, true)
        void client.invalidateQueries({ queryKey: ['gym', gymId] })
      }
      // The change may have been saved even though no answer came back, or the record changed meanwhile.
      if (!(error instanceof ApiError) || error.status === 404 || error.status === 409) reload()
      if (!onFail?.(error)) toastError(errorText(error))
    },
  })
}
