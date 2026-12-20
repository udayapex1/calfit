import { useQuery } from '@tanstack/react-query'
import * as Device from 'expo-device'
import { Platform } from 'react-native'

import { useSession } from '@/state/session'
import { clearDraft } from '@/state/workout-draft'
import { useWorkspace } from '@/state/workspace'

import { auth, request } from './client'
import { queryClient, useWrite, type BodyOf } from './query'
import type { GuardianRequested, Me, OtpRequested, PhoneVerified, Profile, SignedIn } from './types'

const meKey = ['me'] as const
export type ProfileInput = BodyOf<'/api/v1/users/me/profile', 'put'>
export type ProfileChange = BodyOf<'/api/v1/users/me/profile', 'patch'>

export function useMe() {
  const signedIn = useSession((s) => s.status === 'signedIn')
  return useQuery({ queryKey: meKey, queryFn: ({ signal }) => request<Me>('/auth/me', { signal }), enabled: signedIn })
}

/** Sign-up and sign-in are one call. A new account has no phone; adding one later is optional. */
export async function signInWithGoogle(idToken: string) {
  const platform = Platform.OS as 'ios' | 'android' | 'web'
  const result = await request<SignedIn>('/auth/google', {
    method: 'POST',
    public: true,
    body: { idToken, acceptedTerms: true, device: { name: Device.modelName?.slice(0, 100) || 'CALFIT app', platform } },
  })
  queryClient.clear()
  await auth.setSession(result)
  useSession.getState().signedIn()
  return result
}

/** Optional, any time: gym invitations made for a number reach the account once it is verified. */
export const requestPhoneCode = (phone: string) => request<OtpRequested>('/auth/phone/otp/request', { method: 'POST', body: { phone } })

export async function verifyPhone(phone: string, code: string) {
  const result = await request<PhoneVerified>('/auth/phone/verify', { method: 'POST', body: { phone, code } })
  // Gyms linked to this number show up through /auth/me.
  await queryClient.invalidateQueries({ queryKey: meKey })
  return result
}

/** Also connects invitations that an owner prepared for this number since the last refresh. */
export async function refreshMe() {
  await auth.refresh()
  await queryClient.invalidateQueries({ queryKey: meKey })
}

/** Forgets everything on this phone, also when the server cannot be reached. */
export async function clearLocalSession() {
  await auth.setSession(null)
  await clearDraft()
  useWorkspace.getState().reset()
  useSession.getState().signedOut()
  queryClient.clear()
}

export async function signOut(everywhere: boolean, stopPush: () => Promise<void>) {
  await stopPush().catch(() => undefined)
  const refreshToken = auth.getSession()?.refreshToken
  if (everywhere) await request('/auth/logout-all', { method: 'POST' })
  else if (refreshToken) await request('/auth/logout', { method: 'POST', body: { refreshToken }, public: true, timeoutMs: 6000 }).catch(() => undefined)
  await clearLocalSession()
}

/** Permanent. The server asks for `closeGyms` when the person is the only owner of a gym. */
export async function deleteAccount(closeGyms: boolean) {
  await request('/users/me', { method: 'DELETE', body: { confirm: 'DELETE', closeGyms }, timeoutMs: 40_000 })
  await clearLocalSession()
}

export const usernameAvailable = (username: string, signal?: AbortSignal) =>
  request<{ username: string; available: boolean }>('/users/username-available', { query: { username }, signal })

type Fail = { onFail?: (e: unknown) => boolean | void }
/** The profile routes answer with the new state, so the next screen can show at once. */
const merge = (profile: Profile) => queryClient.setQueryData<Me>(meKey, (me) => me && { ...me, ...profile })

export const useSaveProfile = ({ onFail }: Fail) =>
  useWrite<ProfileInput, Profile>({ run: (body) => request('/users/me/profile', { method: 'PUT', body }), refresh: [meKey], onDone: merge, onFail })
export const useEditProfile = ({ onFail, onDone }: Fail & { onDone?: () => void }) =>
  useWrite<ProfileChange, Profile>({ run: (body) => request('/users/me/profile', { method: 'PATCH', body }), refresh: [meKey], onDone: (p) => { merge(p); onDone?.() }, onFail })
/** Saved at once, apart from the rest of the profile. null takes the photo away. */
export const useProfilePhoto = (onDone: () => void) =>
  useWrite<(() => Promise<BodyOf<'/api/v1/users/me/photo', 'put'>>) | null, { avatarUrl: string | null }>({
    run: async (photo) => (photo ? request('/users/me/photo', { method: 'PUT', body: await photo() }) : request('/users/me/photo', { method: 'DELETE' })),
    refresh: [meKey, ['people'], ['feed']],
    onDone: (r) => { queryClient.setQueryData<Me>(meKey, (me) => me && { ...me, ...r }); onDone() },
  })
export const useAskGuardian = ({ onFail, onDone }: Fail & { onDone?: (r: GuardianRequested) => void }) =>
  useWrite<BodyOf<'/api/v1/users/me/guardian', 'post'>, GuardianRequested>({ run: (body) => request('/users/me/guardian', { method: 'POST', body }), refresh: [meKey], onDone, onFail })
export const useVerifyGuardian = ({ onFail }: Fail) =>
  useWrite<string, Profile>({ run: (code) => request('/users/me/guardian/verify', { method: 'POST', body: { code } }), refresh: [meKey], onDone: merge, onFail })
