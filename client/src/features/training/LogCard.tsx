import { router } from 'expo-router'
import { Dumbbell, Trophy } from 'lucide-react-native'
import { View } from 'react-native'

import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { useFitness } from '@/api/workouts'
import { plural } from '@/lib/format'
import { kg } from '@/lib/workout'
import { color } from '@/theme'

/** This week's training and the ways in. Shows its buttons even before the numbers arrive. */
export function LogCard() {
  const { data } = useFitness()
  const week = data?.weeks.at(-1)
  return (
    <Card tone="sky" style={{ gap: 14 }}>
      <View>
        <Text v="heading">Training this week</Text>
        <Text v="small" c={color.inkSoft}>{week ? (week.workouts ? `${plural(week.workouts, 'workout')} · ${kg(week.volumeKg)} lifted` : 'No workout logged yet') : ' '}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button small label="Log workout" icon={Dumbbell} style={{ flexGrow: 1 }} onPress={() => router.push('/workouts/log')} />
        <Button small variant="light" label="Leaderboard" icon={Trophy} style={{ flexGrow: 1 }} onPress={() => router.push('/leaderboard')} />
      </View>
    </Card>
  )
}
