import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { useBroadcasts } from '@/api/notices'
import { useFeed, useSuggestions } from '@/api/social'
import { useChallenges } from '@/api/together'
import { Btn, Ic, Pill, Press, Seg, T, Title } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Avatar } from '@/components/ui'
import { PersonRow } from '@/features/social/PersonRow'
import { PostCard } from '@/features/social/PostCard'
import { ago } from '@/lib/dates'
import { firstName } from '@/lib/format'
import { challengeLine } from '@/lib/together'
import { useCurrent, useGymId } from '@/state/current'
import { color } from '@/theme'

type Tab = 'com' | 'ch' | 'mem'

/** Your gym's page: its news and posts, challenges, and the people who train there. */
export default function Community() {
  const gym = useCurrent()
  const gymId = useGymId()
  const [tab, setTab] = useState<Tab>('com')
  const notices = useBroadcasts(gymId, false)
  const feed = useFeed('gym')
  const challenges = useChallenges()
  const people = useSuggestions(tab === 'mem')
  const refresh = () => { void notices.refetch(); void feed.refetch(); void challenges.refetch(); if (tab === 'mem') void people.refetch() }
  return (
    <Screen refreshing={feed.isRefetching} onRefresh={refresh}>
      <View style={{ gap: 12 }}>
        <View style={{ marginRight: -8 }}><Title t={gym?.gymName ?? 'Your gym'} on={() => router.push('/gyms')} /></View>
        <Seg label="Show" v={tab} on={setTab} o={[['com', 'Community'], ['ch', 'Challenges'], ['mem', 'Members']]} />
      </View>

      {tab === 'com' && <>
        {notices.items.slice(0, 3).map((b) => (
          <Press key={b.broadcastId} small={0.98} accessibilityLabel={`Notice: ${b.title}`} onPress={() => router.push('/notices')} style={{ borderRadius: 26, padding: 20, backgroundColor: b.isPinned ? color.lav : color.soft, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ic n={b.isPinned ? 'pin' : 'bell'} s={18} />
              <T s={13} w={7} style={{ flex: 1 }}>{b.isPinned ? 'Pinned' : 'From your gym'} · {ago(b.sentAt)}</T>
            </View>
            <T s={19} w={8}>{b.title}</T>
            <T numberOfLines={3}>{b.body}</T>
          </Press>
        ))}
        {feed.items.map((p) => <PostCard key={p.postId} post={p} />)}
        {!feed.isPending && !feed.items.length && !notices.items.length && <T c={color.mute} center style={{ padding: 30 }}>News from your gym and posts of its members show up here.</T>}
        {feed.hasNextPage && <Btn k="soft" t="Show more" on={() => void feed.fetchNextPage()} />}
      </>}

      {tab === 'ch' && <>
        {(challenges.data?.items ?? []).filter((c) => c.status === 'PENDING' || c.status === 'ACTIVE').map((c) => (
          <Press key={c.challengeId} small={0.98} accessibilityLabel={c.title} onPress={() => router.push('/challenges')} style={{ borderRadius: 26, padding: 18, backgroundColor: color.soft, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={c.opponent.name} url={c.opponent.avatarUrl} size={42} />
              <View style={{ flex: 1 }}><T w={7}>{c.title}</T><T s={14} c={color.mute}>{challengeLine(c, firstName(c.opponent.name))}</T></View>
              <Pill>{`${c.days} days`}</Pill>
            </View>
            {c.me && c.them && <T s={14} w={7}>You {c.me.text} · {firstName(c.opponent.name)} {c.them.text}</T>}
          </Press>
        ))}
        {!challenges.data?.items.some((c) => c.status === 'PENDING' || c.status === 'ACTIVE') && (
          <View style={{ gap: 10, paddingVertical: 10 }}>
            <T s={30} w={7}>{'Challenge\na friend'}</T>
            <T c={color.mute}>Most check-ins or the best lift, for 3 to 14 days. Open a friend's profile and tap Challenge.</T>
          </View>
        )}
        <Btn k="soft" t="All challenges" on={() => router.push('/challenges')} />
      </>}

      {tab === 'mem' && <>
        <T c={color.mute}>People at your gyms with a public profile.</T>
        <View style={{ gap: 8 }}>{(people.data?.items ?? []).map((p) => <PersonRow key={p.userId} person={p} />)}</View>
        {people.data && !people.data.items.length && <T c={color.mute} center style={{ padding: 30 }}>Nobody new right now. You can also search for a username.</T>}
        <Btn k="soft" t="Find people" on={() => router.push('/explore')} />
      </>}
    </Screen>
  )
}
