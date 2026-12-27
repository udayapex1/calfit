import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { useAuraBoard, useSetAuraSettings } from '@/api/aura'
import type { AuraBoard, AuraBoardKind, AuraPeriod, AuraRow, AuraScope } from '@/api/types'
import { useExercises } from '@/api/workouts'
import { Bar, Btn, Db, Ib, Press, Seg, T, Title } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Avatar, Row } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

const BOARDS: Record<AuraBoardKind, [string, string, string]> = {
  STREAK: ['Streak', 'Days in a row', 'Gym check-ins only. One rest day a week keeps your streak.'],
  STRENGTH: ['Strength', 'Lifts, adjusted for body weight', 'DOTS points: your heaviest set adjusted for body weight, so every size can win. Verified lifts only. Body weight is never shown.'],
  VOLUME: ['Volume', 'Total weight lifted', 'Reps × weight, on days you checked in. Weights are self-reported. Only members who join this board are ranked.'],
  CONSISTENCY: ['Consistency', 'Check-ins', 'Days with a gym check-in.'],
}
const PERIODS: [AuraPeriod, string][] = [['WEEK', 'This week'], ['MONTH', 'This month'], ['ALL', 'All time']]
const LIFTS = ['SQUAT', 'BENCH_PRESS', 'DEADLIFT']
const ord = (n: number) => (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
const who = (r: AuraRow) => (r.isMe ? 'You' : (r.person.name ?? r.person.username ?? 'Someone'))
const first = (r: AuraRow) => who(r).split(' ')[0]
const short = (b: AuraBoard, r: AuraRow) => (b.board === 'STREAK' || b.board === 'CONSISTENCY' ? String(r.score) : b.board === 'VOLUME' ? `${r.score} t` : r.score.toFixed(1))

/** Aura: who is ahead at your gym, in your city or among the people you follow. */
export function AuraScreen() {
  const gym = useCurrent()
  const exercises = useExercises()
  const [board, setBoard] = useState<AuraBoardKind>('STREAK')
  const [scope, setScope] = useState<AuraScope>('GYM')
  const [period, setPeriod] = useState<AuraPeriod>('MONTH')
  const [exercise, setExercise] = useState('SQUAT')
  const [longest, setLongest] = useState(false)
  const [weightClass, setWeightClass] = useState(false)
  const [sheet, setSheet] = useState<'' | 'board' | 'filter'>('')
  const query = useAuraBoard({ gymId: gym?.gymId ?? '', board, scope, period, exercise, longest, weightClass })
  const join = useSetAuraSettings()
  const lifts = (exercises.data?.items ?? []).filter((o) => LIFTS.includes(o.key))
  const pick = (f: () => void) => () => { f(); setSheet('') }
  const weighs = board === 'STRENGTH' || board === 'VOLUME'
  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <View style={{ gap: 12, marginRight: -8 }}>
        <Title t={BOARDS[board][0]} on={() => setSheet('board')} right={<>
          <Ib n="fil" t="Filter" on={() => setSheet('filter')} />
          <Ib n="cog" t="Aura boards and body weight" on={() => router.push('/aura-settings')} />
        </>} />
        <View style={{ marginRight: 8 }}><Seg label="Board" v={scope} on={setScope} o={[['GYM', 'My gym'], ['CITY', 'My city'], ['FRIENDS', 'Friends']]} /></View>
      </View>
      <Loaded query={query} rows={4}>
        {(b) => {
          const all = b.items
          const i = all.findIndex((r) => r.isMe)
          const me = i >= 0 ? all[i] : b.me
          const up = me ? all.slice(0, i >= 0 ? i : all.length).reverse().find((r) => r.score > me.score) : undefined
          const gap = up && me ? Math.round((up.score - me.score) * 10) / 10 : 0
          const unit = { STREAK: gap === 1 ? 'day' : 'days', CONSISTENCY: gap === 1 ? 'check-in' : 'check-ins', VOLUME: 'tonnes', STRENGTH: 'points' }[b.board]
          const what = (b.board === 'STRENGTH' ? b.exerciseName : b.board === 'STREAK' ? (b.longest ? 'Longest ever' : 'Current streak') : PERIODS.find((p) => p[0] === b.period)![1])
            + (b.weightClass && b.myClass ? `, ${b.myClass.toLowerCase()}` : '') + (b.scope === 'CITY' && b.city ? `, ${b.city}` : b.scope === 'GYM' ? `, ${b.gymName}` : ', people you follow')
          return <>
            <T s={14} c={color.mute} style={{ marginTop: -6, paddingLeft: 4 }}>{what}</T>
            {all.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingTop: 10 }}>
                {[1, 0, 2].map((n) => {
                  const r = all[n]
                  if (!r) return <View key={n} style={{ flex: 1 }} />
                  return (
                    <Press key={r.person.userId} accessibilityLabel={`${r.rank}${ord(r.rank)}, ${who(r)}, ${r.text}`} onPress={() => openPerson(r.person.userId)} style={{ flex: 1, alignItems: 'center' }}>
                      <View style={{ marginBottom: -14, zIndex: 1, borderRadius: 40, borderWidth: 3, borderColor: color.app }}><Avatar name={r.person.name} url={r.person.avatarUrl} size={n ? 44 : 54} /></View>
                      <View style={{ alignSelf: 'stretch', height: [128, 108, 96][n], borderRadius: 24, paddingTop: 18, alignItems: 'center', backgroundColor: n ? color.soft : color.lav }}>
                        <T s={14} numberOfLines={1} style={{ paddingHorizontal: 6 }}>{first(r)}</T>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T s={23} w={8}>{short(b, r)}</T>{b.board === 'STREAK' && <Db s={17} />}</View>
                        <T s={12} c={n ? color.mute : color.ink}>{r.rank}{ord(r.rank)}</T>
                      </View>
                    </Press>
                  )
                })}
              </View>
            )}
            {me
              ? (
                <View style={{ borderRadius: 28, backgroundColor: color.ink, padding: 20, gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><T s={36} w={8} c={color.onInk}>{me.rank}</T><T s={17} w={8} c={color.onInk}>{ord(me.rank)}</T></View>
                    <View style={{ flex: 1 }}>
                      <T w={7} c={color.onInk}>{up ? `${gap} ${unit} behind ${first(up)}` : 'Nobody ahead of you'}</T>
                      <T s={14} c={color.onInkMute}>You: {me.text}</T>
                    </View>
                    {up && <Avatar name={up.person.name} url={up.person.avatarUrl} size={34} />}
                  </View>
                  {up ? <Bar p={Math.max(0.06, me.score / up.score)} bg="rgba(255,255,255,0.12)" /> : b.scope === 'GYM' && <Btn h t="Take on your city" on={() => setScope('CITY')} />}
                </View>
              )
              : <Prompt b={b} busy={join.isPending} join={(k) => join.mutate({ [k]: true })} />}
            <View style={{ gap: 2 }}>
              {all.slice(3).map((r) => (
                <Press key={r.person.userId} small={0.98} accessibilityLabel={`${r.rank}${ord(r.rank)}, ${who(r)}, ${r.text}`} onPress={() => openPerson(r.person.userId)}
                  style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 6 }, r.isMe && { backgroundColor: color.soft, borderRadius: 24, paddingRight: 14 }]}>
                  <T w={7} c={color.mute} center style={{ width: 26 }}>{r.rank}</T>
                  <Avatar name={r.person.name} url={r.person.avatarUrl} size={42} />
                  <View style={{ flex: 1 }}>
                    <T w={7} numberOfLines={1}>{who(r)}</T>
                    {b.scope === 'CITY' && !!r.gymName && <T s={13} c={color.mute} numberOfLines={1}>{r.gymName}</T>}
                  </View>
                  <T w={7}>{r.text}</T>
                </Press>
              ))}
            </View>
            <T s={14} c={color.mute}>{BOARDS[b.board][2]}{b.scope === 'CITY' ? ' The city board shows only people who joined it.' : ''}</T>
          </>
        }}
      </Loaded>
      <Sheet open={sheet === 'board'} onClose={() => setSheet('')} title="Aura board">
        {(Object.keys(BOARDS) as AuraBoardKind[]).map((k) => <Row key={k} title={BOARDS[k][0]} sub={BOARDS[k][1]} selected={board === k} chevron={false} onPress={pick(() => setBoard(k))} />)}
      </Sheet>
      <Sheet open={sheet === 'filter'} onClose={() => setSheet('')} title={board === 'STREAK' ? 'Show' : board === 'STRENGTH' ? 'Lift' : 'Period'}>
        {board === 'STREAK'
          ? <>
            <Row title="Current streak" selected={!longest} chevron={false} onPress={pick(() => setLongest(false))} />
            <Row title="Longest ever" selected={longest} chevron={false} onPress={pick(() => setLongest(true))} />
          </>
          : board === 'STRENGTH'
            ? (lifts.length ? lifts : [{ key: 'SQUAT', name: 'Squat' }]).map((o) => <Row key={o.key} title={o.name} selected={exercise === o.key} chevron={false} onPress={pick(() => setExercise(o.key))} />)
            : PERIODS.map(([p, t]) => <Row key={p} title={t} selected={period === p} chevron={false} onPress={pick(() => setPeriod(p))} />)}
        {weighs && <>
          <T s={19} w={7} style={{ paddingTop: 12 }}>Compare with</T>
          <Row title="Everyone" selected={!weightClass} chevron={false} onPress={pick(() => setWeightClass(false))} />
          <Row title="My weight class" sub="Set your body weight in Aura settings" selected={weightClass} chevron={false} onPress={pick(() => setWeightClass(true))} />
        </>}
      </Sheet>
    </Screen>
  )
}

/** Why you are not on this board, and the way on. */
function Prompt({ b, busy, join }: { b: AuraBoard; busy: boolean; join: (k: 'cityBoard' | 'volumeBoard') => void }) {
  const box = (title: string, text: string, action?: { t: string; on: () => void }) => (
    <View style={{ gap: 10, paddingVertical: 12 }}>
      <T s={30} w={7}>{title}</T>
      <T c={color.mute}>{text}</T>
      {action && <Btn t={action.t} disabled={busy} on={action.on} style={{ alignSelf: 'flex-start', marginTop: 6 }} />}
    </View>
  )
  if (b.scope === 'CITY' && !b.city) return box('No city yet', 'Your gym has not set its city, so there is no city board for it.')
  if (b.scope === 'CITY' && !b.joined.city) return box(`Compete with\nall of ${b.city}`, 'Every gym in your city on one board. People at other gyms will see your name, gym and rank, and can find you by name.', { t: 'Join the city board', on: () => join('cityBoard') })
  if (b.board === 'STRENGTH' && (!b.joined.strength || b.needsBodyWeight)) return box("You're not\non this board", 'Add your body weight and join the strength board. Your weight is never shown to anyone.', { t: 'Set up strength', on: () => router.push('/aura-settings') })
  if (b.board === 'VOLUME' && !b.joined.volume) return box("You're not\non this board", 'Only members who opt in are ranked by volume. Your gym will see your total.', { t: 'Join this board', on: () => join('volumeBoard') })
  if (b.weightClass && !b.myClass) return box('No weight class', 'Set your body weight to compare with people your size.', { t: 'Add body weight', on: () => router.push('/aura-settings') })
  return box('Nothing to rank\nfor you yet', b.board === 'STRENGTH' ? 'Log this lift and ask your gym to verify it.' : 'Check in at your gym to get on the board.')
}
