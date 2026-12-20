import { router } from 'expo-router'
import { Activity, CalendarCheck, Dumbbell, History, Plus, Settings, Trophy, Wallet } from 'lucide-react-native'
import { Pressable, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useStreak } from '@/api/check-ins'
import { usePerson } from '@/api/social'
import { useFitness } from '@/api/workouts'
import { BarChart } from '@/components/BarChart'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, IconButton, Row, RowIcon, Section, Split, Stat } from '@/components/ui'
import { dayNumber, formatDay } from '@/lib/dates'
import { plural } from '@/lib/format'
import { kg, kgShort, setText } from '@/lib/workout'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

import { LiftTag } from './LiftTag'

/** The fitness profile: streak, training volume and personal records. Settings are one tap away. */
export function ProfileScreen({ back }: { back?: boolean }) {
  const { data: me } = useMe()
  const current = useCurrent()
  const streak = useStreak()
  const fitness = useFitness()
  const person = usePerson(me?.id ?? '').data
  if (!me) return null
  return (
    <Screen
      back={back} title={back ? 'Your training' : 'Profile'}
      right={back ? undefined : <IconButton icon={Settings} label="Account and settings" onPress={() => router.push('/account')} />}
      refreshing={fitness.isRefetching} onRefresh={() => { void fitness.refetch(); void streak.refetch() }}
    >
      <Card tone="lav" style={{ gap: 12, borderRadius: 32 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Avatar name={me.name} url={me.avatarUrl} size={64} ring />
          <View style={{ flex: 1 }}>
            <Text v="heading">{me.name}</Text>
            <Text v="small" c={color.inkSoft}>@{me.username}{current ? ` · ${current.gymName}` : ''}</Text>
          </View>
        </View>
        {!!me.bio && <Text>{me.bio}</Text>}
        <View style={{ flexDirection: 'row', gap: 24 }}>
          {(['followers', 'following'] as const).map((side) => (
            <Pressable key={side} accessibilityRole="link" hitSlop={8} onPress={() => router.push({ pathname: '/people/connections', params: { id: me.id, side } })} style={({ pressed }) => [{ flexDirection: 'row', gap: 5, minHeight: 28, alignItems: 'center' }, pressed && { opacity: 0.6 }]}>
              <Text v="strong" num>{(side === 'followers' ? person?.followersCount : person?.followingCount) ?? '–'}</Text><Text c={color.inkSoft}>{side}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <Split>
        <Stat narrow tone="sun" value={streak.data ? String(streak.data.currentStreak) : '–'} label="Day streak" onPress={() => router.push('/streak')} />
        <Stat narrow value={fitness.data ? String(fitness.data.totalWorkouts) : '–'} label="Workouts" onPress={() => router.push('/workouts')} />
        <Stat narrow value={fitness.data ? kgShort(fitness.data.totalVolumeKg) : '–'} label="Kg lifted" />
      </Split>
      <Button label="Log workout" icon={Plus} onPress={() => router.push('/workouts/log')} />
      <Loaded query={fitness} rows={3} height={90}>
        {(f) => <>
          {f.totalWorkouts > 0 && (
            <Card style={{ gap: 12 }}>
              <Text v="heading">Volume per week</Text>
              <BarChart
                summary={`${kg(f.weeks.at(-1)?.volumeKg ?? 0)} this week`}
                data={f.weeks.map((w) => ({ key: w.weekStart, label: `${dayNumber(w.weekStart)}/${Number(w.weekStart.slice(5, 7))}`, value: w.volumeKg, shown: kgShort(w.volumeKg), detail: `Week of ${formatDay(w.weekStart)}: ${kg(w.volumeKg)} in ${plural(w.workouts, 'workout')}` }))}
              />
            </Card>
          )}
          <Section title="Personal records">
            {f.records.length === 0 && <Empty icon={Dumbbell} title="No records yet" text="Log a bench press, squat, deadlift or another listed exercise with weight. Your best set becomes your record." />}
            {f.records.map((r) => (
              <Card key={r.exercise} label={`${r.name}: ${setText(r)}`} onPress={() => router.push({ pathname: '/records/[exercise]', params: { exercise: r.exercise } })} style={{ gap: 10, padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text v="strong">{r.name}</Text>
                    <Text v="small" c={color.mute}>{r.previous ? `Before: ${setText(r.previous)}` : 'First record'} · {formatDay(r.performedOn)}</Text>
                  </View>
                  <Text v="heading" num>{setText(r)}</Text>
                </View>
                <LiftTag status={r.status} />
              </Card>
            ))}
          </Section>
        </>}
      </Loaded>
      <Section title="More">
        {back && current && <Row left={<RowIcon icon={Trophy} />} title="Leaderboard" sub={`Best lifts at ${current.gymName}`} onPress={() => router.push('/leaderboard')} />}
        <Row left={<RowIcon icon={History} />} title="Workout history" onPress={() => router.push('/workouts')} />
        <Row left={<RowIcon icon={CalendarCheck} />} title="Attendance and badges" onPress={() => router.push('/streak')} />
        <Row left={<RowIcon icon={Activity} />} title="Your activity" sub="What you shared with others" onPress={() => router.push({ pathname: '/people/[id]', params: { id: me.id } })} />
        {!back && current?.role === 'MEMBER' && <Row left={<RowIcon icon={Wallet} />} title="Your fees" sub="What you owe and every receipt" onPress={() => router.push('/my-fees')} />}
        {!back && <Row left={<RowIcon icon={Settings} />} title="Account and settings" sub="Profile, gyms, sharing, notifications and sign out" onPress={() => router.push('/account')} />}
      </Section>
    </Screen>
  )
}
