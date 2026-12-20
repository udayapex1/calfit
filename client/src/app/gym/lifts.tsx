import { ShieldCheck } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import type { LiftRequest } from '@/api/types'
import { useLiftRequests, useReviewLift } from '@/api/workouts'
import { ListScreen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Avatar, Button, Card } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { relativeDay } from '@/lib/dates'
import { setText } from '@/lib/workout'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function LiftRequests() {
  const gymId = useGymId()
  const { canWrite } = useAccess()
  const list = useLiftRequests(gymId)
  const [declining, setDeclining] = useState<LiftRequest | null>(null)
  const review = useReviewLift(gymId, (ok) => { setDeclining(null); toast(ok ? 'Lift verified' : 'Lift not verified') })
  return <>
    <ListScreen
      back title="Lifts to verify" list={list} gap={12} keyOf={(r) => r.liftId}
      top={<><AccessBanner /><Text c={color.mute}>Verify only what you or another trainer saw. The member gets a message.</Text></>}
      empty={{ icon: ShieldCheck, title: 'Nothing to verify', text: 'When a member asks you to confirm a record, it waits here.' }}
      row={(r) => (
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar name={r.user.name} url={r.user.avatarUrl} size={50} />
            <View style={{ flex: 1 }}><Text v="strong">{r.user.name}</Text><Text v="small" c={color.mute}>{r.name} · {relativeDay(r.performedOn)}</Text></View>
            <Text v="heading" num>{setText(r)}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Verify" style={{ flex: 1 }} disabled={!canWrite || review.isPending} busy={review.isPending && review.variables.liftId === r.liftId && review.variables.approve} onPress={() => review.mutate({ liftId: r.liftId, approve: true })} />
            <Button small label="Decline" variant="light" style={{ flex: 1 }} disabled={!canWrite || review.isPending} onPress={() => setDeclining(r)} />
          </View>
        </Card>
      )}
    />
    <Confirm open={!!declining} onClose={() => setDeclining(null)} title="Decline this lift?" text={declining ? `${declining.user.name}'s ${declining.name.toLowerCase()} of ${setText(declining)} leaves the leaderboard. This cannot be undone.` : ''} action="Decline" danger busy={review.isPending} onConfirm={() => declining && review.mutate({ liftId: declining.liftId, approve: false })} />
  </>
}
