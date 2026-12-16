import { Redirect } from 'expo-router'
import { View } from 'react-native'

import { useMe } from '@/api/auth'
import { Logo, Prop } from '@/components/Brand'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { GymList } from '@/features/account/GymList'
import { SignOutButton } from '@/features/account/SignOutButton'
import { firstName } from '@/lib/format'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

/** For someone without an active gym. Moves on by itself when the owner approves. */
export default function Start() {
  const me = useMe()
  if (useCurrent()) return <Redirect href="/" />
  return (
    <Screen background={color.page} refreshing={me.isRefetching} onRefresh={() => void me.refetch()}>
      <Logo />
      <Card tone="lav" style={{ borderRadius: 36, padding: 24, minHeight: 190, overflow: 'hidden', justifyContent: 'flex-end' }}>
        <Prop kind="bell" paint="orange" size={110} rotate={12} style={{ right: 10, top: 12 }} />
        <Text v="label">Hi {firstName(me.data?.name ?? null)}</Text>
        <Text v="display">Find{'\n'}your club.</Text>
      </Card>
      <GymList />
      <View><SignOutButton /></View>
    </Screen>
  )
}
