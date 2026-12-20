import type { ExpoConfig } from 'expo/config'

// EAS project @udaypareta/calfit (from `eas init`). The env var can override it.
const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || 'f97f6721-5b72-499d-9208-34de525cf463'

const config: ExpoConfig = {
  name: 'CALFIT',
  owner: 'udaypareta',
  slug: 'calfit',
  version: '1.0.0',
  // The front-desk QR holds calfit://check-in?gym=…&t=…, so the phone's own camera app can open it here too.
  scheme: ['oneclub', 'calfit'],
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.calfit.app',
    supportsTablet: true,
    infoPlist: { LSApplicationQueriesSchemes: ['whatsapp', 'tel'] },
  },
  android: {
    package: 'com.calfit.app',
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#B7A0FB' },
    // Expo push on Android needs a Firebase config file. Leave it unset to build without push.
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    'expo-status-bar',
    'expo-sharing',
    // Deliberately blank: the logo is drawn by the opening animation (src/components/Intro.tsx), which starts from an empty
    // screen. Without an image Android 12+ would show the app icon here.
    ['expo-splash-screen', { image: './assets/splash-blank.png', imageWidth: 160, backgroundColor: '#E4DCFB' }],
    [
      'expo-camera',
      { cameraPermission: 'CALFIT uses the camera to scan the check-in code at your gym.', recordAudioAndroid: false, microphonePermission: false },
    ],
    [
      'expo-location',
      { locationWhenInUsePermission: 'CALFIT checks that you are at the gym when you check in. Your location is not stored.' },
    ],
    ['expo-notifications', { color: '#12121A' }],
    // Google Sign-In. Android needs no setting here (its OAuth client is matched by package name and SHA-1).
    // iOS needs the reversed iOS client ID as a URL scheme; leave it unset until there is an iOS client.
    ...(process.env.GOOGLE_IOS_URL_SCHEME
      ? [['@react-native-google-signin/google-signin', { iosUrlScheme: process.env.GOOGLE_IOS_URL_SCHEME }] as [string, object]]
      : []),
  ],
  experiments: { typedRoutes: true },
  // androidPush: Android push needs the Firebase file; without it the app hides its push prompts.
  extra: { eas: { projectId }, androidPush: !!process.env.GOOGLE_SERVICES_JSON },
}

export default config
