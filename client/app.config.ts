import type { ExpoConfig } from 'expo/config'

// EAS project @udaypareta/calfit (from `eas init`). The env var can override it.
const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || 'f97f6721-5b72-499d-9208-34de525cf463'

const urbanist = (file: string) => `./node_modules/@expo-google-fonts/urbanist/${file}.ttf`
/** Home-screen widgets (src/features/widgets). Android redraws them by itself every hour, so a new day shows up. */
const widget = (name: string, label: string, description: string, columns: 2 | 4, preview: string) => ({
  name, label, description,
  minWidth: columns === 4 ? '250dp' : '110dp', minHeight: '110dp', targetCellWidth: columns, targetCellHeight: 2,
  resizeMode: 'horizontal|vertical' as const, updatePeriodMillis: 3_600_000, previewImage: `./assets/widgets/${preview}.png`,
})

const CAMERA = 'CALFIT uses the camera to scan the check-in code at your gym and to take photos and short videos that you share.'
const MIC = 'CALFIT records sound with the short videos you take for your story or your homies.'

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
    // Added by templates and libraries but never used. Photos come through the system picker, files stay in app storage.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
      'android.permission.DUMP',
    ],
    // Expo push on Android needs a Firebase config file. Leave it unset to build without push.
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    './plugins/with-local-expo-repos.js',
    'expo-router',
    'expo-font',
    'expo-secure-store',
    'expo-status-bar',
    'expo-sharing',
    'expo-video',
    // Deliberately blank: the logo is drawn by the opening animation (src/components/Intro.tsx), which starts from an empty
    // screen. Without an image Android 12+ would show the app icon here.
    ['expo-splash-screen', { image: './assets/splash-blank.png', imageWidth: 160, backgroundColor: '#E4DCFB' }],
    [
      'expo-camera',
      { cameraPermission: CAMERA, recordAudioAndroid: true, microphonePermission: MIC },
    ],
    ['expo-image-picker', { cameraPermission: CAMERA, photosPermission: 'CALFIT opens your photos and videos so that you can pick one to share.', microphonePermission: MIC }],
    [
      'expo-location',
      { locationWhenInUsePermission: 'CALFIT checks that you are at the gym when you check in. Your location is not stored.' },
    ],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#9A7CF5' }],
    [
      'react-native-android-widget',
      {
        fonts: [urbanist('500Medium/Urbanist_500Medium'), urbanist('700Bold/Urbanist_700Bold'), urbanist('800ExtraBold/Urbanist_800ExtraBold')],
        widgets: [
          widget('Streak', 'Streak', 'Your streak and the last 7 days', 4, 'streak'),
          widget('CheckIn', 'Check in', 'Open the scanner with one tap', 2, 'check-in'),
          widget('GymToday', 'Gym today', 'For owners: check-ins today and this week', 4, 'gym-today'),
          widget('Badge', 'Next badge', 'How close your next badge is', 2, 'badge'),
        ],
      },
    ],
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
