import { router } from 'expo-router'
import { Dumbbell, Salad } from 'lucide-react-native'
import { View } from 'react-native'

import type { MyPlan } from '@/api/types'
import { Prop } from '@/components/Brand'
import { Text } from '@/components/Text'
import { Avatar, Card, Tag } from '@/components/ui'
import { ago, formatDay } from '@/lib/dates'
import { color } from '@/theme'

export function planPeriod(p: { startDate: string | null; endDate: string | null }) {
  if (p.startDate && p.endDate) return `${formatDay(p.startDate)} to ${formatDay(p.endDate)}`
  if (p.startDate) return `From ${formatDay(p.startDate)}`
  return p.endDate ? `Until ${formatDay(p.endDate)}` : null
}

export function PlanCard({ plan }: { plan: MyPlan }) {
  const workout = plan.kind === 'WORKOUT'
  const period = planPeriod(plan)
  return (
    <Card tone={plan.status === 'ARCHIVED' ? 'white' : workout ? 'sun' : 'sky'} label={`${workout ? 'Workout' : 'Diet'} plan, ${plan.title}`} onPress={() => router.push({ pathname: '/my-plan/[id]', params: { id: plan.assignmentId } })} style={{ gap: 10, overflow: 'hidden', minHeight: 150 }}>
      {plan.status === 'ACTIVE' && (workout ? <Prop kind="dumbbell" paint="slate" size={92} rotate={-16} style={{ right: -14, top: 8 }} /> : <Prop kind="ball" paint="teal" size={64} style={{ right: 8, top: 18 }} />)}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Tag label={workout ? 'Workout' : 'Diet'} icon={workout ? Dumbbell : Salad} tone={plan.status === 'ARCHIVED' ? 'app' : undefined} />
        {plan.status === 'ACTIVE' && !plan.viewedAt && <Tag label="New" tone="ink" />}
      </View>
      <Text v="title" style={{ paddingRight: 70 }}>{plan.title}</Text>
      {period && <Text v="small" c={color.inkSoft}>{period}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 'auto' }}>
        <Avatar name={plan.assignedBy.name} url={plan.assignedBy.avatarUrl} size={34} ring />
        <Text v="small" style={{ flex: 1 }}>{plan.assignedBy.name ?? 'Your trainer'} · {plan.gym.gymName}{'\n'}{ago(plan.sentAt)}</Text>
      </View>
    </Card>
  )
}
