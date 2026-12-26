import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { useCreateGroupChallenge } from '@/api/community'
import { Btn, Ib, Seg, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const LIFTS = [['SQUAT', 'Squat'], ['BENCH_PRESS', 'Bench'], ['DEADLIFT', 'Deadlift']] as [string, string][]
/** Leaves room for one rest day a week. */
const maxGoal = (days: number) => days - Math.floor(days / 7)

/** A challenge for the whole gym or your friends, from today. */
export default function NewGroupChallenge() {
  const { gymId } = useLocalSearchParams<{ gymId?: string }>()
  const [kind, setKind] = useState<'CHECK_INS' | 'LIFT'>('CHECK_INS')
  const [lift, setLift] = useState('SQUAT')
  const [days, setDays] = useState<7 | 14 | 30>(14)
  const [want, setWant] = useState(10)
  const [scope, setScope] = useState<'GYM' | 'FRIENDS'>(gymId ? 'GYM' : 'FRIENDS')
  const goal = Math.min(want, maxGoal(days))
  const create = useCreateGroupChallenge((c) => { toast('Challenge started'); router.replace({ pathname: '/group-challenges/[id]', params: { id: c.challengeId } }) })
  const title = kind === 'CHECK_INS' ? `${goal} check-ins in ${days} days` : `Best ${LIFTS.find((l) => l[0] === lift)![1].toLowerCase()} in ${days} days`
  const start = () => create.mutate({ scope, ...(scope === 'GYM' && gymId ? { gymId } : {}), kind, days, ...(kind === 'CHECK_INS' ? { goal } : { exercise: lift }) })
  return (
    <Screen back footer={<Btn t={create.isPending ? 'Starting…' : 'Start challenge'} disabled={create.isPending} on={start} />}>
      <T s={34} w={8} style={{ minHeight: 84 }}>{title}</T>
      <View style={{ gap: 10 }}>
        <T s={14} w={7} c={color.mute}>Compete on</T>
        <Seg label="Compete on" v={kind} on={setKind} o={[['CHECK_INS', 'Check-ins'], ['LIFT', 'Best lift']]} />
      </View>
      {kind === 'CHECK_INS'
        ? (
          <View style={{ gap: 10 }}>
            <T s={14} w={7} c={color.mute}>Goal</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Ib n="back" t="Fewer check-ins" on={() => setWant(Math.max(1, goal - 1))} style={{ backgroundColor: color.soft, borderRadius: 30, width: 56, height: 56 }} />
              <T s={52} w={8}>{goal}</T>
              <Ib n="plus" t="More check-ins" on={() => setWant(Math.min(maxGoal(days), goal + 1))} style={{ backgroundColor: color.soft, borderRadius: 30, width: 56, height: 56 }} />
            </View>
            <T s={14} c={color.mute} center>At most {maxGoal(days)}: one rest day a week stays free.</T>
          </View>
        )
        : (
          <View style={{ gap: 10 }}>
            <T s={14} w={7} c={color.mute}>Lift</T>
            <Seg label="Lift" v={lift} on={setLift} o={LIFTS} />
            <T s={14} c={color.mute}>The best set logged during the challenge. Lifts your gym rejected do not count.</T>
          </View>
        )}
      <View style={{ gap: 10 }}>
        <T s={14} w={7} c={color.mute}>Length</T>
        <Seg label="Length" v={days} on={setDays} o={[[7, '7 days'], [14, '14 days'], [30, '30 days']]} />
      </View>
      <View style={{ gap: 10 }}>
        <T s={14} w={7} c={color.mute}>Who can join</T>
        <Seg label="Who can join" v={scope} on={setScope} o={gymId ? [['GYM', 'My gym'], ['FRIENDS', 'Friends']] : [['FRIENDS', 'Friends']]} />
      </View>
    </Screen>
  )
}
