import { ApiError, NetworkError, type ErrorBody } from './errors.ts'

export interface TokenPair { accessToken: string; refreshToken: string; expiresIn: number }
export interface Session { accessToken: string; refreshToken: string; expiresAt: number }

export interface AuthDeps {
  baseUrl: string
  fetch: typeof fetch
  now: () => number
  /** Must finish writing before it resolves: a lost refresh token signs the person out. */
  save: (session: Session | null) => Promise<void>
  /** The server ended the session. */
  onSignedOut: (reason: ApiError) => void
  requestId: () => string
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | null | undefined>
  /** Public routes send no token. */
  public?: boolean
  text?: boolean
  signal?: AbortSignal
  timeoutMs?: number
}

const EARLY_MS = 30_000

/**
 * Talks to the API and owns the session tokens.
 *
 * A refresh replaces both tokens at once, and sending a used refresh token ends every session of the person.
 * So there is only ever one refresh at a time, new requests wait for it, and the new pair is stored before use.
 * A request that was already on its way with the old token comes back as 401 and is sent again with the new one.
 */
export function createAuthFetch(deps: AuthDeps) {
  let session: Session | null = null
  let refreshing: Promise<void> | null = null

  async function send(path: string, o: RequestOptions, token?: string): Promise<Response> {
    const url = new URL(deps.baseUrl + path)
    for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
    const isForm = typeof FormData !== 'undefined' && o.body instanceof FormData
    const headers: Record<string, string> = { Accept: 'application/json', 'X-Request-Id': deps.requestId() }
    if (o.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = `Bearer ${token}`

    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; controller.abort() }, o.timeoutMs ?? 20_000)
    const abort = () => controller.abort()
    if (o.signal?.aborted) abort()
    o.signal?.addEventListener('abort', abort)
    try {
      const res = await deps.fetch(url.toString(), {
        method: o.method ?? 'GET',
        headers,
        body: o.body === undefined ? undefined : isForm ? (o.body as FormData) : JSON.stringify(o.body),
        signal: controller.signal,
      })
      // Read the body here, so the timeout covers it too.
      const text = res.status === 204 ? '' : await res.text()
      return { ok: res.ok, status: res.status, text: async () => text } as Response
    } catch (e) {
      if (o.signal?.aborted) throw e
      throw new NetworkError(timedOut)
    } finally {
      clearTimeout(timer)
      o.signal?.removeEventListener('abort', abort)
    }
  }

  async function toError(res: Response): Promise<ApiError> {
    let body: Partial<ErrorBody> = {}
    try { body = JSON.parse(await res.text()) as Partial<ErrorBody> } catch { /* a proxy page, not our API */ }
    return new ApiError({ ...body, statusCode: res.status, code: body.code ?? 'UNKNOWN', message: body.message ?? 'Unexpected answer from the server.' })
  }

  async function setSession(tokens: TokenPair | null) {
    session = tokens && { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, expiresAt: deps.now() + tokens.expiresIn * 1000 }
    await deps.save(session)
  }

  async function end(reason: ApiError) {
    if (!session) return
    await setSession(null)
    deps.onSignedOut(reason)
  }

  function refresh(): Promise<void> {
    refreshing ??= (async () => {
      if (!session) return
      const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken }, timeoutMs: 45_000 })
      if (res.ok) return setSession(JSON.parse(await res.text()) as TokenPair)
      const error = await toError(res)
      // 5xx and 429 say nothing about the session: keep it and let the caller try again.
      if (error.status === 401 || error.status === 403) await end(error)
      throw error
    })().finally(() => { refreshing = null })
    return refreshing
  }

  async function request<T>(path: string, o: RequestOptions = {}): Promise<T> {
    let token: string | undefined
    for (let attempt = 0; ; attempt++) {
      if (!o.public) {
        if (refreshing) await refreshing
        if (session && session.expiresAt - deps.now() < EARLY_MS) await refresh()
        token = session?.accessToken
      }
      const res = await send(path, o, token)
      if (res.ok) {
        const text = await res.text()
        return (o.text ? text : text ? JSON.parse(text) : undefined) as T
      }
      const error = await toError(res)
      if (o.public || !session) throw error
      if (error.status === 401 && attempt < 2) {
        // Another request refreshed while this one was on its way.
        if (refreshing || session.accessToken !== token) continue
        if (error.code === 'TOKEN_EXPIRED') { await refresh(); continue }
      }
      if (error.status === 401 || error.code === 'ACCOUNT_SUSPENDED' || error.code === 'ACCOUNT_DELETED') await end(error)
      throw error
    }
  }

  return {
    request,
    refresh,
    setSession,
    /** Loads a stored session without writing it again. */
    restore: (s: Session | null) => { session = s },
    getSession: () => session,
  }
}
