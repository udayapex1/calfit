import { router } from 'expo-router'
import { Award, Bell, ClipboardList, Dumbbell, Flame, Hand, Heart, IndianRupee, Megaphone, MessageCircle, PartyPopper, Settings, Swords, UserPlus, Users, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'

import { useMarkRead, useNotifications } from '@/api/notices'
import type { AppNotification } from '@/api/types'
import { ListScreen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Card, IconButton, RowIcon } from '@/components/ui'
import { openNotification } from '@/features/account/push'
import { ago } from '@/lib/dates'
import { color } from '@/theme'

const ICON: Record<string, LucideIcon> = { BROADCAST: Megaphone, NEW_PLAN: ClipboardList, JOIN_APPROVED: PartyPopper, FEE_REMINDER: IndianRupee, STREAK_REMINDER: Flame, LIFT_REVIEWED: Dumbbell, FOLLOW: UserPlus, FOLLOW_REQUEST: UserPlus, LIKE: Heart, COMMENT: MessageCircle, FRIEND_POST: Dumbbell, JOIN_REQUEST: UserPlus, PAYMENT_RECEIVED: IndianRupee, BADGE_EARNED: Award, CHEER: PartyPopper, BUDDY_INVITE: Flame, BUDDY_UPDATE: Flame, BUDDY_REMINDER: Flame, CHALLENGE_INVITE: Swords, CHALLENGE_UPDATE: Swords, CIRCLE_INVITE: Users, CIRCLE_UPDATE: Users, CIRCLE_POKE: Hand }

export default function Notifications() {
  const list = useNotifications()
  const read = useMarkRead()
  const open = (n: AppNotification) => { if (!n.readAt) read.mutate(n.id); openNotification(n.type, n.data) }
  return (
    <ListScreen
      back title="Notifications" right={<IconButton icon={Settings} label="Choose what you get" onPress={() => router.push('/notification-settings')} />} list={list} keyOf={(n) => n.id}
      empty={{ icon: Bell, title: 'You are all caught up', text: 'Notices, new plans and reminders show up here.' }}
      row={(n) => (
        <Card tone={n.readAt ? 'white' : 'lav'} label={`${n.readAt ? '' : 'Unread. '}${n.title}. ${n.body ?? ''}`} onPress={() => open(n)} style={{ flexDirection: 'row', gap: 12, padding: 14 }}>
          <RowIcon icon={ICON[n.type] ?? Bell} tone={n.readAt ? 'app' : 'white'} />
          <View style={{ flex: 1 }}>
            <Text v="strong">{n.title}</Text>
            {!!n.body && <Text v="small" numberOfLines={3}>{n.body}</Text>}
            <Text v="small" c={n.readAt ? color.mute : color.inkSoft}>{ago(n.createdAt)}</Text>
          </View>
        </Card>
      )}
    />
  )
}
