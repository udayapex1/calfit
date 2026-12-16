import { Stack } from 'expo-router'

import { color } from '@/theme'

export default function Layout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.page } }}><Stack.Screen name="setup" /></Stack>
}
