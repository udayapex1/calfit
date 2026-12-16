import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/** Keystore or keychain on phones. The web build is only a development preview, so it uses plain storage. */
const web = Platform.OS === 'web'

export const readSecret = (key: string): Promise<string | null> => (web ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key))

export async function writeSecret(key: string, value: string | null): Promise<void> {
  if (web) return value === null ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, value)
  // AFTER_FIRST_UNLOCK: a push can wake the app while the phone is locked.
  return value === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK })
}
