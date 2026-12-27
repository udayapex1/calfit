import { router } from 'expo-router'
import { ClipboardList, HeartHandshake, IndianRupee, Pin, Trophy } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useMyCheckIns, useStreak } from '@/api/check-ins'
import { useCircles } from '@/api/circle'
import { useMyFees } from '@/api/fees'
import { STAFF_TYPES, useBroadcasts, useNotifications } from '@/api/notices'
import { useChatsUnread } from '@/api/chat'
import { useStoryRings } from '@/api/stories'
import { queryClient } from '@/api/query'
import { useConnections, useFeed, type FeedScope } from '@/api/social'
import type { FeedPost, Streak } from '@/api/types'
import { useMyPlans } from '@/api/training'
import { Btn, Db, Ib, Ic, Mark, Ring, Seg, T } from '@/components/kit'
import { ListScreen } from '@/components/Screen'
import { Row, RowIcon, Tag } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { PostCard } from '@/features/social/PostCard'
import { addDays, formatDay, todayIST } from '@/lib/dates'
import { rupees } from '@/lib/format'
import { streakLine } from '@/lib/streak'
import { useAccess, useCurrent, useGymId } from '@/state/current'
import { color } from '@/theme'

const KEYS = ['me', 'me-streak', 'me-check-ins', 'me-plans', 'me-fitness', 'me-notifications', 'me-buddies', 'me-circle', 'me-chats-unread', 'me-stories', 'me-challenges', 'people']

export default function MemberHome() {
  const gymId = useGymId()
  const [scope, setScope] = useState<FeedScope>('following')
  const feed = useFeed(scope)
  const reload = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['gym', gymId] }), ...KEYS.map((k) => queryClient.invalidateQueries({ queryKey: [k] }))])
  const top = (
    <View style={{ gap: 18 }}>
      <Head />
      <Faces />
      <AccessBanner />
      <Hero />
      <GymNews />
      <View style={{ gap: 12, marginTop: 6 }}>
        <T s={21} w={8}>Activity</T>
        <Seg label="Whose activity" v={scope} on={setScope} o={[['following', 'Friends'], ['gym', 'My gym']]} />
      </View>
    </View>
  )
  return (
    <ListScreen
      top={top} gap={28}
      list={{ ...feed, refetch: (o) => { void reload(); return feed.refetch(o) } }}
      keyOf={(p: FeedPost) => p.postId} row={(p: FeedPost) => <PostCard post={p} />}
      empty={scope === 'following'
        ? { icon: HeartHandshake, title: 'Train together', text: 'Follow people from your gym to see their posts, records and streaks here.', action: { label: 'Find people', onPress: () => router.push('/explore') } }
        : { icon: Trophy, title: 'Nothing here yet', text: 'Posts and new records of people with a public profile at your gym show up here.' }}
    />
  )
}

/** The logo, then search, the inbox and a new post. */
function Head() {
  const { data: me } = useMe()
  const current = useCurrent()
  const unreadList = useNotifications().items.filter((n) => !n.readAt)
  const noticed = unreadList.some((n) => !STAFF_TYPES.has(n.type))
  const bell = unreadList.some((n) => STAFF_TYPES.has(n.type))
  const messages = useChatsUnread(me?.ageGroup === 'ADULT').data?.unread ?? 0
  const unread = noticed || messages > 0
  return (
    <View style={s.head}>
      <Pressable accessibilityRole="button" accessibilityLabel={`CALFIT, ${current?.gymName ?? ''}. Switch gym or role`} onPress={() => router.push('/gyms')} style={({ pressed }) => [s.brand, pressed && { opacity: 0.7 }]}>
        <Mark s={26} a={color.ink} b={color.lav} />
        <T s={25} w={8}>calfit</T>
      </Pressable>
      <Ib n="find" t="Find people" on={() => router.push('/explore')} />
      <Ib n="bell" t={bell ? 'Notices, new' : 'Notices'} on={() => router.push('/bell')} dot={bell && color.alert} />
      <Ib n="msg" t={messages > 0 ? `Inbox, ${messages} new ${messages === 1 ? 'chat' : 'chats'}` : 'Inbox'} on={() => router.push({ pathname: '/inbox', params: messages > 0 || !noticed ? {} : { tab: 'activity' } })} dot={unread && color.alert} />
      {me?.ageGroup === 'ADULT' && <Ib n="plus" t="New post" on={() => router.push('/posts/new')} />}
    </View>
  )
}

/** You and the people you follow. The ring fills with this week's check-ins. */
function Faces() {
  const { data: me } = useMe()
  const streak = useStreak().data
  const following = useConnections(me?.id ?? '', 'following')
  const rings = useStoryRings(me?.ageGroup === 'ADULT').data?.items ?? []
  const week = useWeek()
  if (!me) return null
  const mine = rings.find((r) => r.isMe)
  const others = rings.filter((r) => !r.isMe)
  const withStory = new Set(others.map((r) => r.person.userId))
  const adult = me.ageGroup === 'ADULT'
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 16, paddingHorizontal: 16 }}>
      <View style={s.face}>
        <Pressable accessibilityRole="button" accessibilityLabel={mine ? 'Your story' : adult ? 'Add to your story' : `You, ${streak?.currentStreak ?? 0} day streak`}
          onPress={() => (mine ? router.push({ pathname: '/story/[id]', params: { id: me.id } }) : adult ? router.push({ pathname: '/camera', params: { to: 'story' } }) : router.navigate('/member/me'))} style={s.face}>
          <Ring name={me.name} url={me.avatarUrl} part={mine ? 1 : streak?.checkedInToday ? 1 : week.filter((d) => d.done).length / 7} fresh={!!mine || !!streak?.checkedInToday} />
          <T s={13}>{mine ? 'Your story' : 'You'}</T>
        </Pressable>
        {adult && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add to your story" hitSlop={8} onPress={() => router.push({ pathname: '/camera', params: { to: 'story' } })} style={[s.add, { backgroundColor: color.acc }]}>
            <Ic n="plus" s={14} c={color.onInk} w={2.6} />
          </Pressable>
        )}
      </View>
      {others.map((r) => (
        <Pressable key={r.person.userId} accessibilityRole="button" accessibilityLabel={`${r.person.name ?? r.person.username ?? 'Someone'}, ${r.unseen ? 'new story' : 'story'}`}
          onPress={() => router.push({ pathname: '/story/[id]', params: { id: r.person.userId } })} style={s.face}>
          <Ring name={r.person.name} url={r.person.avatarUrl} part={1} fresh={r.unseen} />
          <T s={13} w={r.unseen ? 7 : 5} numberOfLines={1} style={{ maxWidth: 70 }}>{(r.person.name ?? r.person.username ?? '').split(' ')[0]}</T>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel="Invite a friend to a streak together" onPress={() => router.push('/buddies')} style={s.face}>
        <View style={[s.invite, { backgroundColor: color.soft }]}><Ic n="com" c={color.acc} /></View>
        <T s={13}>Invite</T>
      </Pressable>
      {following.items.filter((p) => !withStory.has(p.userId)).map((p) => (
        <Pressable key={p.userId} accessibilityRole="button" accessibilityLabel={p.name ?? p.username ?? 'Someone'} onPress={() => router.push({ pathname: '/people/[id]', params: { id: p.userId } })} style={s.face}>
          <Ring name={p.name} url={p.avatarUrl} />
          <T s={13} numberOfLines={1} style={{ maxWidth: 70 }}>{(p.name ?? p.username ?? '').split(' ')[0]}</T>
        </Pressable>
      ))}
    </ScrollView>
  )
}

/** Monday to Sunday of this week, with the days you checked in. */
function useWeek() {
  const history = useMyCheckIns()
  const today = todayIST()
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7
  const monday = addDays(today, -dow)
  const days = new Set(history.items.filter((c) => !c.voided).map((c) => c.date))
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => { const d = addDays(monday, i); return { x, d, done: days.has(d), now: d === today } })
}

/** Your streak and this week, from real gym check-ins only. */
function Hero() {
  const streak = useStreak()
  const access = useAccess()
  const week = useWeek()
  const circle = useCircles().data?.circle
  const s0: Streak | undefined = streak.data
  if (!s0) return <View style={[s.hero, { height: 190 }]} />
  const inn = s0.checkedInToday
  const here = (circle?.people ?? []).filter((p) => !p.isMe && p.inToday).map((p) => (p.person.name ?? 'A homie').split(' ')[0])
  const line = inn
    ? (circle?.complete ? 'Your circle is complete' : 'Done for today')
    : here.length > 1 ? `${here.length} homies are in. ${streakLine(s0)}` : here.length ? `${here[0]} is in. ${streakLine(s0)}` : streakLine(s0)
  const blocked = access.state === 'SUSPENDED'
  return (
    <View style={s.hero}>
      <Mark s={190} a={color.white} b={color.white} style={{ position: 'absolute', right: -50, top: -46, opacity: 0.05 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T s={54} w={8} c={color.onInk}>{s0.currentStreak}</T><Db s={34} dark /></View>
        <View style={{ flex: 1 }} accessible accessibilityLabel={`${s0.currentStreak} day streak. ${line}`}>
          <T s={19} w={7} c={color.onInk}>day streak</T>
          <T s={14} c={color.onInkMute} numberOfLines={3}>{line}</T>
        </View>
        {inn ? <Btn h k="soft" t="Circle" on={() => router.navigate('/member/circle')} /> : <Btn h t="Check in" disabled={blocked} on={() => router.push('/check-in')} />}
      </View>
      <View style={s.week}>
        {week.map(({ x, d, done, now }) => (
          <View key={d} accessible accessibilityLabel={`${formatDay(d)}: ${done ? 'checked in' : now ? 'today' : 'no check-in'}`} style={{ alignItems: 'center', gap: 5 }}>
            <View style={[s.day, done && { backgroundColor: color.lav }, now && !done && { borderWidth: 2, borderColor: color.lav }]}>{done && <Ic n="tick" s={17} c={color.ink} w={3} />}</View>
            <T s={12} w={now ? 7 : 5} c={now ? color.onInk : color.onInkMute}>{x}</T>
          </View>
        ))}
      </View>
    </View>
  )
}

/** What the gym needs you to see: a fee to pay, a pinned notice, a new plan. */
function GymNews() {
  const gymId = useGymId()
  const fees = useMyFees(gymId)
  const pinned = useBroadcasts(gymId, true)
  const plans = useMyPlans('ACTIVE')
  const owed = fees.data?.filter((f) => f.balance > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  const fresh = plans.items.filter((p) => !p.viewedAt)
  const notice = pinned.items[0]
  if (!owed && !notice && !fresh.length) return null
  return (
    <View style={{ gap: 8 }}>
      {owed && <Row tone={owed.status === 'OVERDUE' ? 'danger' : 'lemon'} left={<RowIcon icon={IndianRupee} tone="white" />} title={`${rupees(owed.balance)} ${owed.status === 'OVERDUE' ? 'overdue' : 'to pay'}`} sub={`${owed.plan?.name ?? 'Fee'}, due ${formatDay(owed.dueDate)}. Pay at the front desk.`} onPress={() => router.push('/my-fees')} />}
      {notice && <Row tone="app" left={<RowIcon icon={Pin} tone="lav" />} title={notice.title} sub={pinned.items.length > 1 ? `Pinned, and ${pinned.items.length - 1} more` : 'Pinned by your gym'} onPress={() => router.push('/notices')} />}
      {fresh.length > 0 && <Row tone="app" left={<RowIcon icon={ClipboardList} tone="lav" />} title={fresh.length === 1 ? (fresh[0]?.title ?? 'New plan') : `${fresh.length} new plans`} sub="From your trainer" right={<Tag label="New" tone="ink" />} onPress={() => router.push('/plans')} />}
    </View>
  )
}

const s = StyleSheet.create({
  head: { height: 52, flexDirection: 'row', alignItems: 'center', marginRight: -8 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44 },
  face: { alignItems: 'center', gap: 6 },
  invite: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  add: { position: 'absolute', right: 0, top: 46, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.app, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 28, backgroundColor: color.ink, padding: 20, overflow: 'hidden' },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  day: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
})
