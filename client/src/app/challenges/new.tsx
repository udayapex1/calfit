import { router, useLocalSearchParams } from 'expo-router'
import { CalendarCheck, Dumbbell, Swords } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { usePerson } from '@/api/social'
import { useCreateChallenge, type NewChallenge } from '@/api/together'
import { useExercises } from '@/api/workouts'
import { Chips } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Avatar, Button, Card } from '@/components/ui'
import { firstName } from '@/lib/format'
import { toast } from '@/state/toast'
import { color, space } from '@/theme'

const DAYS = [3, 7, 14].map((n) => ({ value: n as NewChallenge['days'], label: `${n} days` }))

export default function NewChallengeScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>()
  const person = usePerson(userId)
  const exercises = useExercises()
  const [kind, setKind] = useState<NewChallenge['kind']>('CHECK_INS')
  const [exercise, setExercise] = useState<string>()
  const [days, setDays] = useState<NewChallenge['days']>(7)
  const name = firstName(person.data?.name ?? null)
  const create = useCreateChallenge(() => { toast(`${name} will get it on their phone`); router.replace('/challenges') })
  const options = exercises.data?.items.map((e) => ({ value: e.key, label: e.name })) ?? []
  const chosen = exercise ?? options[0]?.value
  return (
    <Screen back title="New challenge" footer={<Button label={`Challenge ${name}`} icon={Swords} busy={create.isPending} disabled={kind === 'LIFT' && !chosen} onPress={() => create.mutate({ userId, kind, days, ...(kind === 'LIFT' ? { exercise: chosen } : {}) })} />}>
      {person.data && (
        <View style={st.who}>
          <Avatar name={person.data.name} url={person.data.avatarUrl} size={48} />
          <Text v="heading" style={{ flex: 1 }}>You vs {name}</Text>
        </View>
      )}
      <Text v="label">What counts</Text>
      <View style={{ gap: space.s }}>
        <Kind on={kind === 'CHECK_INS'} icon={CalendarCheck} title="Most check-ins" text="Who checks in on more days." onPress={() => setKind('CHECK_INS')} />
        <Kind on={kind === 'LIFT'} icon={Dumbbell} title="Best lift" text="The heaviest set of one exercise, logged in a workout." onPress={() => setKind('LIFT')} />
      </View>
      {kind === 'LIFT' && options.length > 0 && <Chips label="Exercise" wrap options={options} value={chosen ?? ''} onChange={setExercise} />}
      <Text v="label">How long</Text>
      <Chips label="How long" options={DAYS} value={days} onChange={setDays} />
      <Text v="small" c={color.mute}>{name} has 3 days to accept. It starts on the day they do.</Text>
    </Screen>
  )
}

function Kind({ on, icon: Icon, title, text, onPress }: { on: boolean; icon: typeof Dumbbell; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress}>
      <Card tone={on ? 'lav' : 'white'} style={[st.kind, on && st.on]}>
        <Icon size={24} color={color.ink} />
        <View style={{ flex: 1 }}><Text v="strong">{title}</Text><Text v="small" c={on ? color.inkSoft : color.mute}>{text}</Text></View>
      </Card>
    </Pressable>
  )
}

const st = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  on: { borderWidth: 2, borderColor: color.ink },
})
