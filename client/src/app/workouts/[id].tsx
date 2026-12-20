import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { useDeleteWorkout, useWorkout } from '@/api/workouts'
import { goBack, Screen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, Split, Stat } from '@/components/ui'
import { relativeDay } from '@/lib/dates'
import { kg, setText } from '@/lib/workout'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function WorkoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const query = useWorkout(id)
  const [asking, setAsking] = useState(false)
  const remove = useDeleteWorkout(useGymId(), () => { toast('Workout deleted'); goBack() })
  return <>
    <Screen back title={query.data?.title ?? 'Workout'}>
      <Loaded query={query}>
        {(w) => <>
          <Text c={color.mute}>{relativeDay(w.loggedOn)}</Text>
          <Split>
            <Stat tone="sky" value={kg(w.totalVolumeKg)} label="Volume" />
            <Stat value={String(w.setsCount)} label="Sets" />
          </Split>
          {w.exercises.map((e, i) => (
            <Card key={i} style={{ gap: 6 }}>
              <Text v="strong">{e.name}</Text>
              {e.sets.map((s, n) => <View key={n} style={{ flexDirection: 'row', gap: 12 }}><Text v="small" c={color.mute} style={{ width: 48 }}>Set {n + 1}</Text><Text v="label" num>{setText(s)}</Text></View>)}
            </Card>
          ))}
          <Button label="Delete workout" variant="danger" onPress={() => setAsking(true)} />
        </>}
      </Loaded>
    </Screen>
    <Confirm open={asking} onClose={() => setAsking(false)} title="Delete this workout?" text="Its records go too, also verified ones. Your next best lift becomes the record again." action="Delete" danger busy={remove.isPending} onConfirm={() => remove.mutate(id)} />
  </>
}
