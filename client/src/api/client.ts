import Constants from 'expo-constants'
import { Platform } from 'react-native'

import { useSession } from '@/state/session'
import { readSecret, writeSecret } from '@/state/storage'

import { createAuthFetch, type Session } from './auth-fetch'

const SESSION_KEY = 'oneclub.session'

function baseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '')
  if (configured) return configured.endsWith('/api/v1') ? configured : `${configured}/api/v1`
  // Development: the computer that serves the bundle also runs the backend.
  if (__DEV__) {
    const host = Platform.OS === 'web' ? window.location.hostname : Constants.expoConfig?.hostUri?.split(':')[0]
    return `http://${host ?? 'localhost'}:3000/api/v1`
  }
  throw new Error('Set EXPO_PUBLIC_API_URL before making a release build.')
}

const randomId = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8).padEnd(6, '0')).join('-')

export const auth = createAuthFetch({
  baseUrl: baseUrl(),
  fetch: (...args) => fetch(...args),
  now: Date.now,
  requestId: randomId,
  save: (s) => writeSecret(SESSION_KEY, s && JSON.stringify(s)),
  onSignedOut: (reason) => useSession.getState().ended(reason),
})

export const request = auth.request

export async function restoreSession(): Promise<boolean> {
  const raw = await readSecret(SESSION_KEY)
  let session: Session | null = null
  try { session = raw ? (JSON.parse(raw) as Session) : null } catch { /* damaged value: sign in again */ }
  auth.restore(session)
  return session !== null
}
