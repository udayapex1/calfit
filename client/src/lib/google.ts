import Constants, { ExecutionEnvironment } from 'expo-constants'
import { TurboModuleRegistry } from 'react-native'

/**
 * Google Sign-In, the only way in. This file is the one place that knows how the ID token is obtained:
 * - Expo Go cannot run Google's native sign-in (it is not our app, so Google refuses it). In development there,
 *   in a development build made before the Google library was added, and with EXPO_PUBLIC_GOOGLE_SIGN_IN=fake,
 *   a test token is sent instead. The backend accepts it only with GOOGLE_TOKEN_VERIFIER=fake, which it refuses
 *   in production.
 * - Every other build shows the real Google account picker.
 * Everything after the token (the session, the phone check, the profile) is the same either way.
 */
// Checked without loading the library: loading it without its native part is a fatal error in development,
// even inside try/catch.
const hasNativeGoogle = () => TurboModuleRegistry?.get('RNGoogleSignin') != null

export const usesTestGoogle =
  __DEV__ &&
  (Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    process.env.EXPO_PUBLIC_GOOGLE_SIGN_IN === 'fake' ||
    !hasNativeGoogle())

/** The person closed the Google account picker: not an error to show. */
export class GoogleCancelled extends Error {
  constructor() {
    super('Google sign-in was cancelled.')
  }
}

/** Something on the phone stops Google sign-in; the message is meant for the person. */
export class GoogleUnavailable extends Error {}

/** A test account name becomes one stable test account: the same name signs in to the same account. */
export function testGoogleToken(account: string): string {
  const id = account.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64) || 'tester'
  return `fake-google:${id}`
}

type GoogleModule = typeof import('@react-native-google-signin/google-signin')
let configured: GoogleModule | null = null

// Loaded only when needed: in Expo Go the native part is missing, and importing it there would crash the app.
function google(): GoogleModule {
  if (configured) return configured
  if (!hasNativeGoogle()) throw new GoogleUnavailable('Google sign-in is not part of this build. Rebuild the app (npx expo run:android).')
  const mod = require('@react-native-google-signin/google-signin') as GoogleModule
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
  if (!webClientId) throw new GoogleUnavailable('Google sign-in is not set up in this build (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID).')
  // webClientId makes Google issue the ID token for our web client, which the backend checks it against.
  mod.GoogleSignin.configure({ webClientId, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined })
  configured = mod
  return mod
}

/** Shows the Google account picker and resolves with the ID token for POST /auth/google. */
export async function getGoogleIdToken(): Promise<string> {
  const { GoogleSignin, isErrorWithCode, statusCodes } = google()
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
    // Always offer the account picker, so a person can switch Google accounts after signing out.
    await GoogleSignin.signOut().catch(() => undefined)
    const result = await GoogleSignin.signIn()
    if (result.type === 'cancelled') throw new GoogleCancelled()
    if (!result.data.idToken) throw new GoogleUnavailable('Google did not return a sign-in token. Please try again.')
    return result.data.idToken
  } catch (error) {
    if (error instanceof GoogleCancelled || error instanceof GoogleUnavailable) throw error
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) throw new GoogleCancelled()
      if (error.code === statusCodes.IN_PROGRESS) throw new GoogleUnavailable('Google sign-in is already open.')
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new GoogleUnavailable('Update Google Play services to sign in.')
    }
    throw new GoogleUnavailable('Google sign-in failed. Please try again.')
  }
}
