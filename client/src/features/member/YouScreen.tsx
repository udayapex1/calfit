import { Image } from 'expo-image'
import { router } from 'expo-router'
import { CalendarCheck, ClipboardList, History, Wallet } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useStreak } from '@/api/check-ins'
import { usePerson, usePersonPosts } from '@/api/social'
import type { FeedPost } from '@/api/types'
import { useFitness } from '@/api/workouts'
import { Btn, Db, Flip, Ib, Ic, Mark, Medal, Press, Seg, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Avatar, Row, RowIcon, Section } from '@/components/ui'
import { RecordDisc } from '@/features/social/PostCard'
import { LiftTag } from '@/features/training/LiftTag'
import { BADGE_STEPS } from '@/lib/streak'
import { setText } from '@/lib/workout'
import { useCurrent } from '@/state/current'
import { color, MAX_WIDTH } from '@/theme'

/** Your profile: the coin turns between your photo and your streak. */
export function YouScreen() {
  const { data: me } = useMe()
  const current = useCurrent()
  const streak = useStreak()
  const fitness = useFitness()
  const person = usePerson(me?.id ?? '').data
  const posts = usePersonPosts(me?.id ?? '')
  const [tab, setTab] = useState<0 | 1 | 2>(0)
  const width = Math.min(useWindowDimensions().width, MAX_WIDTH) - 32
  if (!me) return null
  const st = streak.data
  const cur = st?.currentStreak ?? 0
  const best = st?.longestStreak ?? 0
  const earned = new Set(st?.badges.map((b) => b.threshold))
  const tile = (width - 4) / 3
  const coin = (
    <Flip
      size={96}
      a={<Avatar name={me.name} url={me.avatarUrl} size={88} />}
      b={<View style={[s.coin, { backgroundColor: color.lav }]}><T s={34} w={8}>{cur}</T><Db s={24} c={color.ink} /></View>}
    />
  )
  return (
    <Screen
      refreshing={fitness.isRefetching || streak.isRefetching}
      onRefresh={() => { void fitness.refetch(); void streak.refetch(); void posts.refetch() }}
    >
      <View style={{ gap: 0 }}>
        <View style={s.top}>
          <T s={18} w={7} style={{ flex: 1 }} numberOfLines={1}>@{me.username}</T>
          <Ib n="cog" t="Account and settings" on={() => router.push('/account')} />
        </View>
        <View style={[s.banner, { backgroundColor: color.lav }]}><Mark s={210} a={color.violet} b={color.app} style={{ position: 'absolute', right: -24, top: -50 }} /></View>
        <View style={{ alignItems: 'center', marginTop: -50 }}>
          <Press accessibilityLabel={`${me.name ?? 'You'}, ${cur} day streak. Edit your profile`} onPress={() => router.push('/edit-profile')} style={s.coinWrap}>{coin}</Press>
          <T s={26} w={7} style={{ marginTop: 10 }} center>{me.name}</T>
          {current && <T c={color.mute} center>{current.gymName}</T>}
          {!!me.bio && <T center style={{ marginTop: 6, paddingHorizontal: 12 }}>{me.bio}</T>}
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {(['followers', 'following'] as const).map((side) => (
              <Pressable key={side} accessibilityRole="link" hitSlop={4} onPress={() => router.push({ pathname: '/people/connections', params: { id: me.id, side } })} style={({ pressed }) => [{ padding: 8 }, pressed && { opacity: 0.6 }]}>
                <T c={color.mute}><T w={7}>{(side === 'followers' ? person?.followersCount : person?.followingCount) ?? '–'}</T> {side === 'followers' && person?.followersCount === 1 ? 'follower' : side}</T>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={s.stats}>
        {([[cur, 'Streak', () => router.push('/streak')], [best, 'Best', () => router.push('/streak')], [fitness.data?.totalWorkouts ?? '–', 'Workouts', () => router.push('/workouts')]] as const).map(([n, x, go], i) => (
          <Pressable key={x} accessibilityRole="button" accessibilityLabel={`${x}: ${n}`} onPress={go} style={[s.stat, i > 0 && { borderLeftWidth: 1, borderColor: color.line }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><T s={26} w={8}>{n}</T>{i === 0 && <Db s={20} />}</View>
            <T s={14} c={color.mute}>{x}</T>
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn h t="Log workout" on={() => router.push('/workouts/log')} style={{ flex: 1 }} />
        <Btn h k="soft" t="Progress" on={() => router.push('/profile')} style={{ flex: 1 }} />
      </View>

      <Seg label="Show" v={tab} on={setTab} o={[[0, 'Posts'], [1, 'Records'], [2, 'Badges']]} />

      {tab === 0 && (posts.items.length
        ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, borderRadius: 18, overflow: 'hidden' }}>
            {posts.items.map((p) => <Press key={p.postId} small={0.97} accessibilityLabel="Open post" onPress={() => router.push({ pathname: '/posts/[id]', params: { id: p.postId } })}><Tile p={p} s={tile} /></Press>)}
          </View>
        : <T c={color.mute} center style={{ padding: 36 }}>{posts.isPending ? 'Loading…' : 'No posts yet'}</T>)}

      {tab === 1 && (fitness.data?.records.length
        ? <View style={{ gap: 4 }}>
            {fitness.data.records.map((r) => (
              <Press key={r.exercise} small={0.98} accessibilityLabel={`${r.name}: ${setText(r)}`} onPress={() => router.push({ pathname: '/records/[exercise]', params: { exercise: r.exercise } })} style={s.record}>
                <RecordDisc r={r} size={58} />
                <View style={{ flex: 1, gap: 4 }}><T w={7} numberOfLines={1}>{r.name}</T><LiftTag status={r.status} /></View>
                <T s={28} w={8}>{Math.round(r.weightKg * 10) / 10}<T s={15}> kg</T></T>
              </Press>
            ))}
          </View>
        : <T c={color.mute} center style={{ padding: 36 }}>Log a bench press, squat, deadlift or another listed exercise with weight. Your best set becomes your record.</T>)}

      {tab === 2 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {BADGE_STEPS.map((b) => (
            <View key={b} style={{ width: '33.33%', alignItems: 'center', marginBottom: 22, gap: 6 }}>
              <Medal b={b} p={earned.has(b) ? 1 : best / b} />
              <T s={14} c={color.mute}>{earned.has(b) || best >= b ? 'Earned' : `${b - cur} to go`}</T>
            </View>
          ))}
        </View>
      )}

      <Section title="More">
        <Row left={<RowIcon icon={CalendarCheck} />} title="Attendance and streak" sub="Check-ins, rest days and pauses" onPress={() => router.push('/streak')} />
        <Row left={<RowIcon icon={History} />} title="Workout history" onPress={() => router.push('/workouts')} />
        <Row left={<RowIcon icon={ClipboardList} />} title="Your plans" sub="Workout and diet plans from your trainer" onPress={() => router.push('/plans')} />
        {current?.role === 'MEMBER' && <Row left={<RowIcon icon={Wallet} />} title="Your fees" sub="What you owe and every receipt" onPress={() => router.push('/my-fees')} />}
      </Section>
    </Screen>
  )
}

/** One square of the posts grid. */
function Tile({ p, s: size }: { p: FeedPost; s: number }) {
  const box = { width: size, height: size }
  if (p.photo) return <Image source={p.photo.url} recyclingKey={p.photo.url} contentFit="cover" style={[box, { backgroundColor: color.soft }]} accessibilityLabel={p.caption ?? 'Photo'} />
  const r = p.records[0]
  if (r) return <View style={[box, { backgroundColor: color.pale, alignItems: 'center', justifyContent: 'center' }]}><RecordDisc r={r} size={size * 0.86} /></View>
  if (p.badge) return (
    <View style={[box, { backgroundColor: color.ink, padding: size * 0.08, justifyContent: 'space-between' }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T s={size * 0.27} w={8} c={color.onInk}>{p.badge.threshold}</T><Db s={size * 0.18} dark /></View>
      <T s={Math.max(10, size * 0.07)} w={7} c={color.lav}>days in a row</T>
    </View>
  )
  if (p.kind === 'CHECK_IN') return <View style={[box, { backgroundColor: color.soft, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 }]}><Ic n="pin" c={color.acc} s={size * 0.24} /><T s={12} w={7} center numberOfLines={2}>{p.gymName ?? 'Checked in'}</T></View>
  return <View style={[box, { backgroundColor: color.soft, padding: 10, justifyContent: 'center' }]}><T s={13} w={7} numberOfLines={5}>{p.caption}</T></View>
}

const s = StyleSheet.create({
  top: { height: 52, flexDirection: 'row', alignItems: 'center', marginRight: -8 },
  banner: { height: 92, borderRadius: 28, overflow: 'hidden' },
  coinWrap: { borderRadius: 60, backgroundColor: color.app, padding: 2 },
  coin: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', minHeight: 56, justifyContent: 'center' },
  record: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 82 },
})
