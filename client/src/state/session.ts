import { create } from 'zustand'

import type { ApiError } from '@/api/errors'

interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn'
  /** Why the server ended the session, to show on the sign-in screen. */
  notice: string | null
  signedIn: () => void
  signedOut: () => void
  ended: (reason: ApiError) => void
}

export const useSession = create<SessionState>((set) => ({
  status: 'loading',
  notice: null,
  signedIn: () => set({ status: 'signedIn', notice: null }),
  signedOut: () => set({ status: 'signedOut', notice: null }),
  ended: (reason) => set({ status: 'signedOut', notice: reason.status === 403 || reason.code === 'REFRESH_TOKEN_REUSED' ? reason.message : 'Your session has ended. Please sign in again.' }),
}))
