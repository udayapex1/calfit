import { Stack } from 'expo-router'

import { color } from '@/theme'

// The first screen listed is the one that opens when the session ends.
export const unstable_settings = { anchor: 'sign-in' }

export default function Layout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.page } }}>
      <Stack.Screen name="sign-in" />
    </Stack>
  )
}
