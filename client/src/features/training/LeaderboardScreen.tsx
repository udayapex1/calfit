import { useLocalSearchParams } from 'expo-router'
import { BadgeCheck, Trophy } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import type { LeaderboardEntry } from '@/api/types'
import { useExercises, useLeaderboard } from '@/api/workouts'
import { Chips } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Card } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { setText } from '@/lib/workout'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

const PODIUM = [color.lemon, color.line, color.sun]

function Entry({ e }: { e: LeaderboardEntry }) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Opens the profile" onPress={() => openPerson(e.userId)} accessibilityLabel={`Rank ${e.rank}: ${e.isMe ? 'you' : e.name}, ${setText(e)}${e.verified ? ', verified' : ''}`} style={({ pressed }) => [s.entry, e.isMe && { backgroundColor: color.lav, borderColor: color.lav }, pressed && { opacity: 0.75 }]}>
      <View style={[s.rank, e.rank <= 3 && { backgroundColor: PODIUM[e.rank - 1] }]}><Text v="label" num allowFontScaling={false}>{e.rank}</Text></View>
      <Avatar name={e.name} url={e.avatarUrl} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text v="strong" numberOfLines={1}>{e.isMe ? 'You' : e.name}</Text>
        <Text v="small" c={e.isMe ? color.inkSoft : color.mute} numberOfLines={1}>@{e.username}</Text>
      </View>
      {e.verified && <BadgeCheck size={20} color={color.ink} fill={color.mint} />}
      <Text v="strong" num>{setText(e)}</Text>
    </Pressable>
  )
}

export function LeaderboardScreen({ back }: { back?: boolean }) {
  const params = useLocalSearchParams<{ exercise?: string }>()
  const { data: me } = useMe()
  const gym = useCurrent()
  const exercises = useExercises()
  const [exercise, setExercise] = useState(params.exercise ?? 'BENCH_PRESS')
  const [only, setOnly] = useState<'all' | 'verified'>('all')
  const query = useLeaderboard(gym?.gymId ?? '', exercise, only === 'verified')
  return (
    <Screen back={back} title="Leaderboard" refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Text c={color.mute}>Best lifts at {gym?.gymName}. Heaviest weight first, then reps.</Text>
      <Chips label="Exercise" value={exercise} onChange={setExercise} options={(exercises.data?.items ?? [{ key: 'BENCH_PRESS', name: 'Bench press' }]).map((e) => ({ value: e.key, label: e.name }))} />
      <Chips label="Which lifts" value={only} onChange={setOnly} options={[{ value: 'all', label: 'All lifts' }, { value: 'verified', label: 'Verified only' }]} />
      {me?.privacy === 'PRIVATE' && <Card tone="sky"><Text v="small">Your profile is private, so only you see yourself on this list.</Text></Card>}
      <Loaded query={query} rows={5}>
        {(b) => b.items.length === 0
          ? <Empty icon={Trophy} title="Nobody here yet" text={b.verifiedOnly ? 'No verified lift in this exercise. Open your record and ask your gym to verify it.' : 'Log this exercise and be the first on the list.'} />
          : <View style={{ gap: 8 }}>
              {b.items.map((e) => <Entry key={e.userId} e={e} />)}
              {b.me && !b.items.some((e) => e.isMe) && <Entry e={b.me} />}
            </View>}
      </Loaded>
    </Screen>
  )
}

const s = StyleSheet.create({
  entry: { minHeight: 62, borderRadius: 31, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 18, paddingVertical: 8 },
  rank: { minWidth: 32, height: 32, borderRadius: 16, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
})
