import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createAuthFetch, type Session } from '../src/api/auth-fetch.ts'
import { ApiError, NetworkError } from '../src/api/errors.ts'

const MIN = 60_000

/** A small backend with the documented rules: a refresh kills both old tokens, and reuse ends everything. */
function setup() {
  const s = { now: 1_000_000, access: 'a1', refresh: 'r1', expired: false, refreshes: 0, calls: [] as string[], saved: undefined as Session | null | undefined, ended: [] as string[], refreshStatus: 200, delay: 1 }
  const used = new Set<string>()
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
  const fail = (status: number, code: string) => json(status, { statusCode: status, code, message: code })
  const fakeFetch = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname
    const token = (init.headers as Record<string, string>).Authorization?.slice(7)
    if (path.endsWith('/auth/refresh')) {
      s.refreshes++
      await new Promise((r) => setTimeout(r, s.delay))
      const sent = JSON.parse(String(init.body)).refreshToken as string
      if (s.refreshStatus !== 200) return fail(s.refreshStatus, 'SERVICE_UNAVAILABLE')
      if (used.has(sent)) return fail(401, 'REFRESH_TOKEN_REUSED')
      if (sent !== s.refresh) return fail(401, 'REFRESH_TOKEN_INVALID')
      used.add(sent)
      const n = s.refreshes + 1
      s.access = `a${n}`; s.refresh = `r${n}`; s.expired = false
      return json(200, { accessToken: s.access, refreshToken: s.refresh, expiresIn: 900 })
    }
    s.calls.push(`${path.split('/').pop()}:${token}`)
    await new Promise((r) => setTimeout(r, s.delay))
    if (token !== s.access) return fail(401, 'SESSION_REVOKED')
    if (s.expired) return fail(401, 'TOKEN_EXPIRED')
    return json(200, { ok: path })
  }) as typeof fetch
  const api = createAuthFetch({
    baseUrl: 'http://x/api/v1', fetch: fakeFetch, now: () => s.now, requestId: () => 'request-1',
    save: async (v) => { s.saved = v }, onSignedOut: (e) => s.ended.push(e.code),
  })
  api.restore({ accessToken: 'a1', refreshToken: 'r1', expiresAt: s.now + 15 * MIN })
  return { s, api }
}

test('many requests with an expired token cause one refresh', async () => {
  const { s, api } = setup()
  s.expired = true
  const results = await Promise.all(['one', 'two', 'three', 'four'].map((p) => api.request<{ ok: string }>(`/${p}`)))
  assert.equal(results.length, 4)
  assert.equal(s.refreshes, 1)
  assert.deepEqual(s.ended, [])
  assert.equal(s.saved?.refreshToken, 'r2')
})

test('a request that was on its way during a refresh is sent again, not signed out', async () => {
  const { s, api } = setup()
  s.delay = 5
  const slow = api.request('/slow')
  const refreshed = api.refresh()
  await Promise.all([slow, refreshed])
  assert.equal(s.refreshes, 1)
  assert.deepEqual(s.ended, [])
})

test('refreshes before the token runs out', async () => {
  const { s, api } = setup()
  s.now += 14 * MIN + 45_000
  await api.request('/one')
  assert.equal(s.refreshes, 1)
  assert.deepEqual(s.calls, ['one:a2'])
})

test('a server fault during refresh keeps the session', async () => {
  const { s, api } = setup()
  s.expired = true
  s.refreshStatus = 503
  await assert.rejects(api.request('/one'), (e) => e instanceof ApiError && e.status === 503)
  assert.deepEqual(s.ended, [])
  assert.equal(api.getSession()?.refreshToken, 'r1')
})

test('a session ended by the server signs out once', async () => {
  const { s, api } = setup()
  s.access = 'other'
  await Promise.allSettled([api.request('/one'), api.request('/two')])
  assert.deepEqual(s.ended, ['SESSION_REVOKED'])
  assert.equal(s.saved, null)
})

test('no answer is a NetworkError and keeps the session', async () => {
  const api = createAuthFetch({
    baseUrl: 'http://x', fetch: (async (_u: string, i: RequestInit) => new Promise((_, no) => i.signal?.addEventListener('abort', () => no(new Error('aborted'))))) as typeof fetch,
    now: Date.now, requestId: () => 'request-1', save: async () => {}, onSignedOut: () => assert.fail('signed out'),
  })
  api.restore({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 15 * MIN })
  await assert.rejects(api.request('/one', { timeoutMs: 10 }), (e) => e instanceof NetworkError && e.timedOut)
})
