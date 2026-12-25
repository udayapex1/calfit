import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import type { LeaderboardEntry } from '@/api/types'
import { useExercises, useLeaderboard } from '@/api/workouts'
import { Bar, Btn, Ib, Press, T, Title } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Avatar, Row } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { setText } from '@/lib/workout'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

const ord = (n: number) => (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
const who = (e: LeaderboardEntry) => (e.isMe ? 'You' : (e.name ?? e.username ?? 'Someone'))

/** Aura: who lifts the most at your gym. Heaviest set first, then reps. */
export function AuraScreen() {
  const gym = useCurrent()
  const exercises = useExercises()
  const [exercise, setExercise] = useState('BENCH_PRESS')
  const [verified, setVerified] = useState(false)
  const [sheet, setSheet] = useState<'' | 'lift' | 'filter'>('')
  const board = useLeaderboard(gym?.gymId ?? '', exercise, verified)
  const options = exercises.data?.items ?? [{ key: 'BENCH_PRESS', name: 'Bench press' }]
  const name = options.find((o) => o.key === exercise)?.name ?? 'Lifts'
  const pick = (f: () => void) => () => { f(); setSheet('') }
  return (
    <Screen refreshing={board.isRefetching} onRefresh={() => void board.refetch()}>
      <View style={{ gap: 4, marginRight: -8 }}>
        <Title t={name} on={() => setSheet('lift')} right={<Ib n="fil" t="Which lifts" on={() => setSheet('filter')} />} />
        <T s={14} c={color.mute} style={{ paddingLeft: 4 }}>{verified ? 'Verified lifts' : 'All lifts'} at {gym?.gymName}</T>
      </View>
      <Loaded query={board} rows={4}>
        {(b) => {
          const all = [...b.items, ...(b.me && !b.items.some((e) => e.isMe) ? [b.me] : [])]
          const i = all.findIndex((e) => e.isMe), me = all[i]
          const up = me ? all.slice(0, i).reverse().find((e) => e.weightKg > me.weightKg || (e.weightKg === me.weightKg && e.reps > me.reps)) : undefined
          const gap = up && me ? Math.round((up.weightKg - me.weightKg) * 10) / 10 : 0
          if (!all.length) return (
            <View style={{ gap: 10, paddingVertical: 20 }}>
              <T s={30} w={7}>{'Nobody on\nthis board yet'}</T>
              <T c={color.mute}>{b.verifiedOnly ? 'No verified lift in this exercise. Open your record and ask your gym to verify it.' : 'Log this exercise and be the first on the board.'}</T>
              <Btn t="Log workout" on={() => router.push('/workouts/log')} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
            </View>
          )
          return <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingTop: 10 }}>
              {[1, 0, 2].map((n) => {
                const e = all[n]
                if (!e || n >= b.items.length) return <View key={n} style={{ flex: 1 }} />
                return (
                  <Press key={e.userId} accessibilityLabel={`${e.rank}${ord(e.rank)}, ${who(e)}, ${setText(e)}`} onPress={() => openPerson(e.userId)} style={{ flex: 1, alignItems: 'center' }}>
                    <View style={{ marginBottom: -14, zIndex: 1, borderRadius: 40, borderWidth: 3, borderColor: color.app }}><Avatar name={e.name} url={e.avatarUrl} size={n ? 44 : 54} /></View>
                    <View style={{ alignSelf: 'stretch', height: [128, 108, 96][n], borderRadius: 24, paddingTop: 18, alignItems: 'center', backgroundColor: n ? color.soft : color.lav }}>
                      <T s={14} numberOfLines={1} style={{ paddingHorizontal: 6 }}>{who(e)}</T>
                      <T s={23} w={8}>{Math.round(e.weightKg * 10) / 10}<T s={13} w={7}> kg</T></T>
                      <T s={12} c={n ? color.mute : color.ink}>{e.reps} reps · {e.rank}{ord(e.rank)}</T>
                    </View>
                  </Press>
                )
              })}
            </View>
            {me && (
              <View style={{ borderRadius: 28, backgroundColor: color.ink, padding: 20, gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><T s={36} w={8} c={color.onInk}>{me.rank}</T><T s={17} w={8} c={color.onInk}>{ord(me.rank)}</T></View>
                  <View style={{ flex: 1 }}>
                    <T w={7} c={color.onInk}>{up ? (gap > 0 ? `${gap} kg behind ${who(up)}` : `A few reps behind ${who(up)}`) : 'Nobody ahead of you'}</T>
                    <T s={14} c={color.onInkMute}>Your best: {setText(me)}{me.verified ? ', verified' : ''}</T>
                  </View>
                  {up && <Avatar name={up.name} url={up.avatarUrl} size={34} />}
                </View>
                {up && <Bar p={Math.max(0.06, me.weightKg / up.weightKg)} bg="rgba(255,255,255,0.12)" />}
              </View>
            )}
            <View style={{ gap: 2 }}>
              {all.slice(3).map((e) => (
                <Press key={e.userId} small={0.98} accessibilityLabel={`${e.rank}${ord(e.rank)}, ${who(e)}, ${setText(e)}`} onPress={() => openPerson(e.userId)}
                  style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 6 }, e.isMe && { backgroundColor: color.soft, borderRadius: 24, paddingRight: 14 }]}>
                  <T w={7} c={color.mute} center style={{ width: 26 }}>{e.rank}</T>
                  <Avatar name={e.name} url={e.avatarUrl} size={42} />
                  <View style={{ flex: 1 }}><T w={7} numberOfLines={1}>{who(e)}</T>{e.verified && <T s={13} c={color.acc}>Verified</T>}</View>
                  <T w={7}>{setText(e)}</T>
                </Press>
              ))}
            </View>
            <T s={14} c={color.mute}>Your best set in each exercise, at this gym. Weights are self-reported unless verified by your gym. Private profiles only see themselves.</T>
          </>
        }}
      </Loaded>
      <Sheet open={sheet === 'lift'} onClose={() => setSheet('')} title="Lift">
        {options.map((o) => <Row key={o.key} title={o.name} selected={o.key === exercise} chevron={false} onPress={pick(() => setExercise(o.key))} />)}
      </Sheet>
      <Sheet open={sheet === 'filter'} onClose={() => setSheet('')} title="Which lifts">
        <Row title="All lifts" sub="Including self-reported ones" selected={!verified} chevron={false} onPress={pick(() => setVerified(false))} />
        <Row title="Verified only" sub="Confirmed by your gym" selected={verified} chevron={false} onPress={pick(() => setVerified(true))} />
      </Sheet>
    </Screen>
  )
}
