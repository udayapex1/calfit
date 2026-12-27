import { router, useIsFocused, useLocalSearchParams } from 'expo-router'
import { Bell, MessageCircle } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useChats } from '@/api/chat'
import { useCircles } from '@/api/circle'
import { useNotifications } from '@/api/notices'
import { useBuddies } from '@/api/together'
import type { ChatSummary } from '@/api/types'
import { Db, Ib, Nd, Pill, Press, Seg, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Empty, Loaded, Loading } from '@/components/States'
import { Avatar } from '@/components/ui'
import { NotificationCard } from '@/features/inbox/NotificationCard'
import { chatName, Duo } from '@/features/inbox/parts'
import { ago } from '@/lib/dates'
import { color } from '@/theme'

/** Messages with friends and homies, and the activity that used to live behind the bell. */
export default function Inbox() {
  const { tab } = useLocalSearchParams<{ tab?: string }>()
  const [t, setT] = useState<0 | 1>(tab === 'activity' ? 1 : 0)
  const { data: me } = useMe()
  const adult = me?.ageGroup === 'ADULT'
  const chats = useChats(adult, useIsFocused())
  const notes = useNotifications()
  const unread = notes.items.some((n) => !n.readAt)
  return (
    <Screen back refreshing={chats.isRefetching || notes.isRefetching} onRefresh={() => { void chats.refetch(); void notes.refetch() }}
      right={<Ib n="cog" t="Choose what you get" on={() => router.push('/notification-settings')} />}>
      <T s={32} w={7}>Inbox</T>
      <Seg label="Show" v={t} on={setT} o={[[0, (chats.data?.unread ?? 0) > 0 ? `Messages · ${chats.data!.unread}` : 'Messages'], [1, unread ? 'Activity · New' : 'Activity']]} />
      {t === 0
        ? !adult
          ? <Empty icon={MessageCircle} title="For people aged 18 and over" text="Messages are not open to younger members." />
          : <Loaded query={chats} rows={4}>
              {(c) => c.items.length === 0
                ? <Empty icon={MessageCircle} title="No messages yet" text="Open a friend's profile and tap Message. Once you have homies, your circle gets a group chat here." />
                : <View style={{ gap: 2, marginHorizontal: -8 }}>{c.items.map((chat) => <ChatRow key={chat.chatId} chat={chat} />)}</View>}
            </Loaded>
        : notes.isPending
          ? <Loading rows={4} />
          : notes.items.length === 0
            ? <Empty icon={Bell} title="You are all caught up" text="Notices, new plans and reminders show up here." />
            : <View style={{ gap: 8 }}>
                {notes.items.slice(0, 30).map((n) => <NotificationCard key={n.id} n={n} />)}
                {notes.items.length > 30 && <Press onPress={() => router.push('/notifications')} style={{ padding: 12, alignItems: 'center' }}><T w={7} c={color.acc}>See all</T></Press>}
              </View>}
    </Screen>
  )
}

function ChatRow({ chat }: { chat: ChatSummary }) {
  const { data: me } = useMe()
  const circles = useCircles(me?.ageGroup === 'ADULT')
  const buddies = useBuddies()
  const homies = chat.kind === 'HOMIES'
  const circle = homies && circles.data ? [circles.data.circle, ...circles.data.memberOf].find((c) => c.owner.userId === chat.owner?.userId) : undefined
  const pair = !homies ? buddies.data?.items.find((b) => b.partner.userId === chat.person?.userId) : undefined
  const streak = circle?.streak.current ?? pair?.current ?? 0
  const title = chatName(chat, me?.id)
  const sub = chat.last?.text ?? (homies ? `${chat.size} in the circle. Say hi` : 'Say hi')
  return (
    <Press small={0.98} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: chat.chatId } })} style={s.row}
      accessibilityLabel={`${title}. ${chat.unread ? `${chat.unread} new. ` : ''}${sub}`}>
      {homies ? <Duo people={chat.people} /> : <Avatar name={chat.person?.name ?? null} url={chat.person?.avatarUrl} size={46} />}
      <View style={{ flex: 1 }}>
        <T w={7} numberOfLines={1}>{title}</T>
        <T s={14} c={chat.unread ? color.ink : color.mute} w={chat.unread ? 7 : 5} numberOfLines={1}>{sub}{chat.last ? ` · ${ago(chat.last.at)}` : ''}</T>
      </View>
      {streak > 0 && <Pill><View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Nd n={streak} /><Db s={14} /></View></Pill>}
      {chat.unread > 0 && <View accessibilityElementsHidden style={[s.dot, { backgroundColor: color.acc }]} />}
    </Press>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingHorizontal: 8, borderRadius: 18 },
  dot: { width: 10, height: 10, borderRadius: 5 },
})
