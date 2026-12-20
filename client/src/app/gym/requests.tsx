import { UserCheck } from 'lucide-react-native'
import { View } from 'react-native'

import { useDecideJoin, useJoinRequests } from '@/api/gyms'
import { ListScreen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Avatar, Button, Card } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { ago } from '@/lib/dates'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function Requests() {
  const gymId = useGymId()
  const { canWrite } = useAccess()
  const list = useJoinRequests(gymId)
  const decide = useDecideJoin(gymId, (d) => toast(d.status === 'ACTIVE' ? 'Member approved' : 'Request declined'))
  const busy = (id: string, approve: boolean) => decide.isPending && decide.variables.memberId === id && decide.variables.approve === approve
  return (
    <ListScreen
      back title="Join requests" list={list} gap={12} keyOf={(r) => r.memberId} top={<AccessBanner />}
      empty={{ icon: UserCheck, title: 'No open requests', text: 'People who join with your gym code wait here for your approval.' }}
      row={(r) => (
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar name={r.user.name} url={r.user.avatarUrl} size={50} />
            <View style={{ flex: 1 }}><Text v="strong">{r.user.name}</Text><Text v="small" c={color.mute}>{r.user.phoneMasked} · {ago(r.requestedAt)}</Text></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Approve" style={{ flex: 1 }} disabled={!canWrite || decide.isPending} busy={busy(r.memberId, true)} onPress={() => decide.mutate({ memberId: r.memberId, approve: true })} />
            <Button small label="Decline" variant="light" style={{ flex: 1 }} disabled={!canWrite || decide.isPending} busy={busy(r.memberId, false)} onPress={() => decide.mutate({ memberId: r.memberId, approve: false })} />
          </View>
        </Card>
      )}
    />
  )
}
