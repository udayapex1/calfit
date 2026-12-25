import { Award, Bell, ClipboardList, Dumbbell, Flame, Hand, Heart, IndianRupee, Megaphone, MessageCircle, PartyPopper, Swords, UserPlus, Users, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'

import { useMarkRead } from '@/api/notices'
import type { AppNotification } from '@/api/types'
import { Text } from '@/components/Text'
import { Card, RowIcon } from '@/components/ui'
import { openNotification } from '@/features/account/push'
import { ago } from '@/lib/dates'
import { color } from '@/theme'

const ICON: Record<string, LucideIcon> = { BROADCAST: Megaphone, NEW_PLAN: ClipboardList, JOIN_APPROVED: PartyPopper, FEE_REMINDER: IndianRupee, STREAK_REMINDER: Flame, LIFT_REVIEWED: Dumbbell, FOLLOW: UserPlus, FOLLOW_REQUEST: UserPlus, LIKE: Heart, COMMENT: MessageCircle, FRIEND_POST: Dumbbell, JOIN_REQUEST: UserPlus, PAYMENT_RECEIVED: IndianRupee, BADGE_EARNED: Award, CHEER: PartyPopper, BUDDY_INVITE: Flame, BUDDY_UPDATE: Flame, BUDDY_REMINDER: Flame, CHALLENGE_INVITE: Swords, CHALLENGE_UPDATE: Swords, CIRCLE_INVITE: Users, CIRCLE_UPDATE: Users, CIRCLE_POKE: Hand, MESSAGE: MessageCircle }

/** One notification. Opening it marks it read and goes where it points. */
export function NotificationCard({ n }: { n: AppNotification }) {
  const read = useMarkRead()
  const open = () => { if (!n.readAt) read.mutate(n.id); openNotification(n.type, n.data) }
  return (
    <Card tone={n.readAt ? 'white' : 'lav'} label={`${n.readAt ? '' : 'Unread. '}${n.title}. ${n.body ?? ''}`} onPress={open} style={{ flexDirection: 'row', gap: 12, padding: 14 }}>
      <RowIcon icon={ICON[n.type] ?? Bell} tone={n.readAt ? 'app' : 'white'} />
      <View style={{ flex: 1 }}>
        <Text v="strong">{n.title}</Text>
        {!!n.body && <Text v="small" numberOfLines={3}>{n.body}</Text>}
        <Text v="small" c={n.readAt ? color.mute : color.inkSoft}>{ago(n.createdAt)}</Text>
      </View>
    </Card>
  )
}
