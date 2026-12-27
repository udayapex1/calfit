import { create } from 'zustand'

import { color } from '@/theme'
import { type AccentId, saveAccent, savedAccent, tonesOf } from '@/theme/accent'

/** The accent colour in use. Changing it redraws the app: the root keys its screens on `id`. */
export const useAccent = create<{ id: AccentId }>(() => ({ id: savedAccent() }))

export function setAccent(id: AccentId): void {
  if (useAccent.getState().id === id) return
  saveAccent(id)
  Object.assign(color as Record<string, string>, tonesOf(id))
  useAccent.setState({ id })
}
