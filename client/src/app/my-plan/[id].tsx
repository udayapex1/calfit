import { useLocalSearchParams } from 'expo-router'
import { Flame } from 'lucide-react-native'

import { useMyPlan } from '@/api/training'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Card, Tag } from '@/components/ui'
import { planPeriod } from '@/features/training/PlanCard'
import { Exercises, Meals } from '@/features/training/PlanContent'
import { color } from '@/theme'

export default function MyPlan() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const query = useMyPlan(id)
  const p = query.data
  return (
    <Screen back title={p?.title} sub={p && [p.assignedBy.name, p.gym.gymName, planPeriod(p)].filter(Boolean).join(' · ')} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Loaded query={query}>
        {({ plan, note, status }) => <>
          {status === 'ARCHIVED' && <Tag tone="app" label="Past plan" />}
          {!!note && <Card tone="lemon" style={{ gap: 4 }}><Text v="label">Note from your trainer</Text><Text>{note}</Text></Card>}
          {!!plan.description && <Text c={color.mute}>{plan.description}</Text>}
          {!!plan.targetCalories && <Tag tone="sky" icon={Flame} label={`Daily target ${plan.targetCalories} kcal`} />}
          {plan.exercises && <Exercises items={plan.exercises} />}
          {plan.meals && <Meals items={plan.meals} />}
        </>}
      </Loaded>
    </Screen>
  )
}
