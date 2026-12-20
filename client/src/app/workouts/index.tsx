import { router } from 'expo-router'
import { Dumbbell, Plus } from 'lucide-react-native'

import { useWorkouts } from '@/api/workouts'
import { ListScreen } from '@/components/Screen'
import { Button, Row, RowIcon } from '@/components/ui'
import { relativeDay } from '@/lib/dates'
import { plural } from '@/lib/format'
import { kg } from '@/lib/workout'

export default function Workouts() {
  const list = useWorkouts()
  return (
    <ListScreen
      back title="Workouts" list={list} keyOf={(w) => w.workoutId}
      empty={{ icon: Dumbbell, title: 'No workouts yet', text: 'Write down your sets and see your volume and records grow.' }}
      row={(w) => (
        <Row
          left={<RowIcon icon={Dumbbell} tone="sky" />} title={w.title ?? w.exercises.map((e) => e.name).slice(0, 2).join(', ')}
          sub={`${relativeDay(w.loggedOn)} · ${plural(w.setsCount, 'set')} · ${kg(w.totalVolumeKg)}`}
          onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: w.workoutId } })}
        />
      )}
      footer={<Button label="Log workout" icon={Plus} onPress={() => router.push('/workouts/log')} />}
    />
  )
}
