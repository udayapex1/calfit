import { router } from 'expo-router'
import { Bell, ChevronsUpDown } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useNotifications } from '@/api/notices'
import { Text } from '@/components/Text'
import { Avatar, IconButton } from '@/components/ui'
import { firstName } from '@/lib/format'
import { ROLE_NAME, useCurrent } from '@/state/current'
import { color, space } from '@/theme'

/** Who you are, where you are, and the way to another gym or role. */
export function GymHeader({ children }: { children?: ReactNode }) {
  const { data: me } = useMe()
  const current = useCurrent()
  const unread = useNotifications().items.some((n) => !n.readAt)
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${current?.gymName}, ${current ? ROLE_NAME[current.role] : ''}. Switch gym or role`} onPress={() => router.push('/gyms')} style={({ pressed }) => [s.who, pressed && { opacity: 0.7 }]}>
        <Avatar name={me?.name ?? null} url={me?.avatarUrl} size={52} />
        <View style={{ flex: 1 }}>
          <Text v="heading" numberOfLines={1}>Hello, {firstName(me?.name ?? null)}</Text>
          <View style={s.gym}>
            <Text v="small" c={color.mute} numberOfLines={1} style={{ flexShrink: 1 }}>{current?.gymName} · {current && ROLE_NAME[current.role]}</Text>
            <ChevronsUpDown size={14} color={color.mute} />
          </View>
        </View>
      </Pressable>
      {children}
      <IconButton icon={Bell} label={unread ? 'Notifications, some unread' : 'Notifications'} badge={unread} onPress={() => router.push('/notifications')} />
    </View>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 52 },
  gym: { flexDirection: 'row', alignItems: 'center', gap: 4 },
})
