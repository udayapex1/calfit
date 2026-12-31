import { Urbanist_500Medium } from '@expo-google-fonts/urbanist/500Medium'
import { Urbanist_700Bold } from '@expo-google-fonts/urbanist/700Bold'
import { Urbanist_800ExtraBold } from '@expo-google-fonts/urbanist/800ExtraBold'
import { QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { clearLocalSession, useMe } from '@/api/auth'
import { restoreSession } from '@/api/client'
import { queryClient } from '@/api/query'
import { OfflineBar, Toasts } from '@/components/Overlays'
import { Screen } from '@/components/Screen'
import { ErrorState } from '@/components/States'
import { Button } from '@/components/ui'
import { Logo } from '@/components/Brand'
import { Intro } from '@/components/Intro'
import { usePush } from '@/features/account/push'
import { useAccent } from '@/state/accent'
import { keepCache, restoreCache } from '@/state/cache'
import { useSession } from '@/state/session'
import { color } from '@/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fonts, fontError] = useFonts({ Urbanist_500Medium, Urbanist_700Bold, Urbanist_800ExtraBold })
  useEffect(() => {
    const stop = keepCache()
    restoreSession()
      .catch(() => false)
      .then(async (found) => { if (found) await restoreCache(); return found })
      .then((found) => (found ? useSession.getState().signedIn() : useSession.getState().signedOut()))
    return stop
  }, [])
  // A missing font is no reason to block check-ins: the system font takes over.
  if (!fonts && !fontError) return null
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Opening />
        <OfflineBar />
        <Toasts />
      </SafeAreaProvider>
    </QueryClientProvider>
  )
}

/** The app, under the opening animation until that has played and the account is known. */
function Opening() {
  const [intro, setIntro] = useState(true)
  const waiting = useWaiting()
  const done = useCallback(() => setIntro(false), [])
  // A new accent colour redraws every screen, as styles read the colours when they draw.
  const accent = useAccent((s) => s.id)
  return (
    <>
      <Navigation key={accent} />
      {intro && <Intro waiting={waiting} onShown={hideSplash} onDone={done} />}
    </>
  )
}
const hideSplash = () => void SplashScreen.hideAsync()

function useWaiting() {
  const status = useSession((s) => s.status)
  const { data: me, error } = useMe()
  return status === 'loading' || (status === 'signedIn' && !me && !error)
}

function Navigation() {
  const status = useSession((s) => s.status)
  const { data: me, error, refetch, isFetching } = useMe()
  const signedOut = status === 'signedOut'
  const waiting = useWaiting()

  const ready = status === 'signedIn' && me?.profileNextStep === 'DONE'
  usePush(ready)

  if (waiting) return null
  if (!signedOut && !me) {
    return (
      <Screen background={color.page}>
        <Logo />
        <ErrorState error={error} onRetry={isFetching ? undefined : refetch} />
        <Button label="Sign out" variant="light" onPress={() => void clearLocalSession()} />
      </Screen>
    )
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.app } }}>
      <Stack.Protected guard={signedOut}><Stack.Screen name="(auth)" /></Stack.Protected>
      <Stack.Protected guard={!signedOut && !ready}><Stack.Screen name="(setup)" /></Stack.Protected>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="index" />
        <Stack.Screen name="start" />
        <Stack.Screen name="member" options={{ animation: 'fade' }} />
        <Stack.Screen name="trainer" options={{ animation: 'fade' }} />
        <Stack.Screen name="owner" options={{ animation: 'fade' }} />
        {['snap', 'camera', 'send', 'story/[id]'].map((name) => <Stack.Screen key={name} name={name} options={{ animation: 'fade', presentation: 'fullScreenModal', contentStyle: { backgroundColor: color.ink } }} />)}
        {['check-in', 'gym/qr'].map((name) => <Stack.Screen key={name} name={name} options={{ animation: 'slide_from_bottom' }} />)}
        {[
          'gyms', 'join', 'create-gym', 'verify-phone', 'notifications', 'notices', 'account', 'edit-profile', 'streak', 'share', 'my-fees', 'my-plan/[id]',
          'gym/edit', 'gym/info', 'gym/requests', 'gym/holidays', 'gym/trends', 'gym/quiet',
          'members/[id]', 'members/add', 'members/import', 'members/imports', 'members/import-detail', 'members/send-plan', 'members/plans',
          'fees/[id]', 'fees/give', 'fees/plans', 'trainers/index', 'trainers/[id]', 'trainers/add', 'trainers/groups/index', 'trainers/groups/new', 'trainers/groups/[id]', 'gym/posts',
          'templates/index', 'templates/view', 'templates/edit', 'broadcast',
          'profile', 'leaderboard', 'workouts/index', 'workouts/log', 'workouts/[id]', 'records/[exercise]', 'gym/lifts',
          'plans', 'explore', 'activity', 'sharing', 'notification-settings', 'people/[id]', 'people/connections', 'posts/new', 'posts/[id]',
          'buddies', 'challenges/index', 'challenges/new', 'homies', 'inbox', 'chat/[id]', 'group-challenges/new', 'group-challenges/[id]', 'aura-settings', 'alerts', 'bell', 'appearance',
        ].map((name) => <Stack.Screen key={name} name={name} />)}
      </Stack.Protected>
    </Stack>
  )
}
