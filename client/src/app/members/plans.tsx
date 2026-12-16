import { router, useLocalSearchParams } from 'expo-router'
import { ClipboardList, Dumbbell, Salad, Send } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useMe } from '@/api/auth'
import { useArchivePlan, useMemberPlans } from '@/api/training'
import type { PlanAssignment } from '@/api/types'
import { ListScreen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button, Card, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { planPeriod } from '@/features/training/PlanCard'
import { agoInline } from '@/lib/dates'
import { useAccess, useCurrent } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function MemberPlans() {
  const { memberId = '', name } = useLocalSearchParams<{ memberId: string; name?: string }>()
  const current = useCurrent()
  const gymId = current?.gymId ?? ''
  const { data: me } = useMe()
  const { canWrite } = useAccess()
  const list = useMemberPlans(gymId, memberId)
  const [ending, setEnding] = useState<PlanAssignment | null>(null)
  const archive = useArchivePlan(gymId, memberId, () => { setEnding(null); toast('Plan ended') })
  return <>
    <ListScreen
      back title={name || 'Member'} sub="Plans sent" list={list} gap={12} keyOf={(p) => p.assignmentId} top={<AccessBanner />}
      footer={<WriteButton label="Send a plan" icon={Send} onPress={() => router.push({ pathname: '/members/send-plan', params: { memberId, name } })} />}
      empty={{ icon: ClipboardList, title: 'No plans yet', text: `Send ${name || 'this member'} a workout, a diet, or both.` }}
      row={(p) => {
        const on = p.status === 'ACTIVE'
        const period = planPeriod(p)
        return (
          <Card tone={!on ? 'white' : p.kind === 'WORKOUT' ? 'sun' : 'sky'} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Tag icon={p.kind === 'WORKOUT' ? Dumbbell : Salad} label={p.kind === 'WORKOUT' ? 'Workout' : 'Diet'} tone={on ? undefined : 'app'} />
              {on ? <Tag label={p.viewedAt ? 'Opened' : 'Not opened yet'} /> : <Tag tone="app" label="Past" />}
            </View>
            <Text v="heading">{p.title}</Text>
            <Text v="small" c={on ? color.inkSoft : color.mute}>{[`Sent ${agoInline(p.sentAt)} by ${p.assignedBy.name ?? 'the team'}`, period].filter(Boolean).join('\n')}</Text>
            {!!p.note && <Text v="small">{p.note}</Text>}
            {on && (current?.role === 'OWNER' || p.assignedBy.userId === me?.id) && <Button small variant="light" label="End this plan" disabled={!canWrite} onPress={() => setEnding(p)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />}
          </Card>
        )
      }}
    />
    <Confirm open={!!ending} onClose={() => setEnding(null)} title="End this plan?" text={`"${ending?.title}" moves to past plans. It cannot be made active again, but you can send it again.`} action="End plan" busy={archive.isPending} onConfirm={() => ending && archive.mutate(ending.assignmentId)} />
  </>
}
