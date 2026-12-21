import { useCallback, useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'

import { errorText } from '@/api/errors'
import { toastError } from '@/state/toast'

import { pushState, startPush, type PushState } from './push'

/** Whether this phone gets notifications, read again when the person comes back from the phone's settings. */
export function usePushState() {
  const [push, setPush] = useState<PushState | null>(null)
  const look = useCallback(() => { pushState().then(setPush, () => setPush('unavailable')) }, [])
  useEffect(() => {
    look()
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look() })
    return () => sub.remove()
  }, [look])
  const turnOn = push === 'off' ? () => { startPush(true).then(setPush, (e: unknown) => toastError(errorText(e))) } : push === 'blocked' ? () => void Linking.openSettings() : undefined
  return { push, turnOn }
}
export const PUSH_TEXT: Record<PushState, string> = { on: 'On for this phone', off: 'Off for this phone', blocked: 'Blocked in the phone settings', unavailable: 'Not available in this version of the app' }
