import AsyncStorage from '@react-native-async-storage/async-storage'

import type { Draft } from '@/lib/workout'

/**
 * The workout being typed. People log between sets, and Android may close the app meanwhile, so it is kept on the
 * phone until it is saved or thrown away. Signing out removes it.
 */
const KEY = 'oneclub.workout-draft'

export async function readDraft(): Promise<Draft | null> {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Draft | null } catch { return null }
}
export const saveDraft = (draft: Draft) => AsyncStorage.setItem(KEY, JSON.stringify(draft)).catch(() => undefined)
export const clearDraft = () => AsyncStorage.removeItem(KEY).catch(() => undefined)
