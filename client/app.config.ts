import type { ExpoConfig } from 'expo/config'

const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID

const config: ExpoConfig = {
  name: 'CALFIT',
  slug: 'oneclub',
  version: '1.0.0',
  // The front-desk QR holds calfit://check-in?gym=…&t=…, so the phone's own camera app can open it here too.
  scheme: ['oneclub', 'calfit'],
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'com.oneclub.mobile',
    supportsTablet: true,
    infoPlist: { LSApplicationQueriesSchemes: ['whatsapp', 'tel'] },
  },
  android: {
    package: 'com.oneclub.mobile',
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
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 160, backgroundColor: '#E4DCFB' }],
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
  extra: projectId ? { eas: { projectId } } : {},
}

export default config
