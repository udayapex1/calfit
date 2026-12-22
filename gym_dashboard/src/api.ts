import { QueryClient, useInfiniteQuery, useMutation, useQuery, type QueryKey } from '@tanstack/react-query'
import { createAuthFetch, type RequestOptions, type Session } from '@shared/auth-fetch.ts'
import { ApiError, errorText } from '@shared/errors.ts'
import type { Me, Page } from '@shared/types.ts'
import { create } from './store'
import { toast } from './toast'

export { ApiError, errorText }
export { hasCode, fieldErrors, NetworkError } from '@shared/errors.ts'

const API = `${(import.meta.env.VITE_API_URL || 'https://calfit-r7ro.onrender.com').replace(/\/+$/, '')}/api/v1`
const KEY = 'calfit.dashboard.session'

const read = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null } catch { return null }
}

// Several tabs share one session. Refresh tokens are single-use: if two tabs refreshed with the same one, the server
// would end every session. So a refresh runs under a lock, and a tab that finds a newer pair already saved uses that.
async function guardedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input)
  if (!url.endsWith('/auth/refresh') || !navigator.locks) return fetch(input, init)
  return navigator.locks.request('calfit-refresh', async () => {
    const sent = (JSON.parse(String(init?.body ?? '{}')) as { refreshToken?: string }).refreshToken
    const saved = read()
    if (saved && saved.refreshToken !== sent && saved.expiresAt > Date.now() + 60_000) {
      const body = JSON.stringify({ accessToken: saved.accessToken, refreshToken: saved.refreshToken, expiresIn: Math.floor((saved.expiresAt - Date.now()) / 1000) })
      return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    const res = await fetch(input, init)
    // Save before the lock opens, so the next tab sees the new pair.
    if (res.ok) {
      const text = await res.text()
      const t = JSON.parse(text) as { accessToken: string; refreshToken: string; expiresIn: number }
      localStorage.setItem(KEY, JSON.stringify({ accessToken: t.accessToken, refreshToken: t.refreshToken, expiresAt: Date.now() + t.expiresIn * 1000 }))
      return new Response(text, { status: res.status, headers: res.headers })
    }
    return res
  })
}

export const useSignedIn = create(() => ({ signedIn: read() !== null, reason: null as string | null }))

export const auth = createAuthFetch({
  baseUrl: API,
  fetch: guardedFetch,
  now: Date.now,
  requestId: () => crypto.randomUUID(),
  save: async (s) => { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY) },
  onSignedOut: (reason) => { queryClient.clear(); useSignedIn.set({ signedIn: false, reason: errorText(reason) }) },
})
auth.restore(read())

// Signing in or out in another tab does the same here.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  const s = read()
  auth.restore(s)
  if (!s && useSignedIn.get().signedIn) { queryClient.clear(); useSignedIn.set({ signedIn: false, reason: null }) }
  if (s && !useSignedIn.get().signedIn) useSignedIn.set({ signedIn: true, reason: null })
})

export const request = <T>(path: string, o?: RequestOptions) => auth.request<T>(path, o)
export const gymPath = (gymId: string, rest = '') => `/gyms/${encodeURIComponent(gymId)}${rest}`

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 20_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status < 500), refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
})

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: ({ signal }) => request<Me>('/auth/me', { signal }), enabled: useSignedIn((s) => s.signedIn) })

export async function signInWithGoogle(idToken: string) {
  const r = await request<{ accessToken: string; refreshToken: string; expiresIn: number }>('/auth/google', {
    method: 'POST', public: true, timeoutMs: 60_000,
    body: { idToken, acceptedTerms: true, device: { name: 'Owner dashboard', platform: 'web' } },
  })
  await auth.setSession(r)
  queryClient.clear()
  useSignedIn.set({ signedIn: true, reason: null })
}

export async function signOut() {
  const s = auth.getSession()
  try { if (s) await request('/auth/logout', { method: 'POST', body: { refreshToken: s.refreshToken }, timeoutMs: 8000 }) } catch { /* signed out here either way */ }
  await auth.setSession(null)
  queryClient.clear()
  useSignedIn.set({ signedIn: false, reason: null })
}

/** A cursor-paged list. */
export function usePages<T, P extends Page<T> = Page<T>>(key: QueryKey, path: string, query: Record<string, string | number | undefined> = {}, enabled = true) {
  const r = useInfiniteQuery({
    queryKey: [...key, query],
    queryFn: ({ pageParam, signal }) => request<P>(path, { query: { limit: 50, ...query, cursor: pageParam }, signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
  })
  return { ...r, items: r.data?.pages.flatMap((p) => p.items) ?? [], first: r.data?.pages[0] }
}

/** Every change: errors become a toast unless `onFail` shows them itself (returns true). */
export function useWrite<V = void, R = unknown>({ run, refresh = [], onDone, onFail, done }: {
  run: (v: V) => Promise<R>
  refresh?: QueryKey[]
  onDone?: (r: R, v: V) => void
  onFail?: (e: unknown) => boolean | void
  /** A short success message. */
  done?: string | ((r: R, v: V) => string)
}) {
  return useMutation<R, unknown, V>({
    mutationFn: run,
    onSuccess: (r, v) => {
      for (const queryKey of refresh) void queryClient.invalidateQueries({ queryKey })
      if (done) toast(typeof done === 'string' ? done : done(r, v))
      onDone?.(r, v)
    },
    onError: (e) => {
      if (!(e instanceof ApiError) || e.status === 404 || e.status === 409) for (const queryKey of refresh) void queryClient.invalidateQueries({ queryKey })
      if (!onFail?.(e)) toast(errorText(e), 'error')
    },
  })
}

/** A file from the API (CSV template, exports), saved by the browser. */
export async function download(path: string, fileName: string) {
  const text = await request<string>(path, { text: true })
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
