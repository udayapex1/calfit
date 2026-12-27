import { router } from 'expo-router'
import { Users } from 'lucide-react-native'

import { useTrainerMembers } from '@/api/training'
import { Prop } from '@/components/Brand'
import { ListScreen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Avatar, Card, Row } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { GymHeader } from '@/features/gym/GymHeader'
import { LiftRequestsRow } from '@/features/gym/LiftRequestsRow'
import { PushCard } from '@/features/member/PushCard'
import { dayOf, formatDay } from '@/lib/dates'
import { useGymId } from '@/state/current'
import { color } from '@/theme'

export default function TrainerHome() {
  const list = useTrainerMembers(useGymId(), 'me')
  return (
    <ListScreen
      list={list} keyOf={(m) => m.memberId}
      top={<>
        <GymHeader />
        <AccessBanner />
        <Card tone="sun" style={{ borderRadius: 36, padding: 24, minHeight: 160, overflow: 'hidden', justifyContent: 'flex-end' }}>
          <Prop kind="dumbbell" paint="slate" size={124} rotate={-16} style={{ right: 4, top: 6 }} />
          <Text v="display">Your{'\n'}members</Text>
          <Text c={color.inkSoft}>Open someone to send a plan.</Text>
        </Card>
        <LiftRequestsRow />
        <PushCard />
      </>}
      empty={{ icon: Users, title: 'No members yet', text: 'The gym owner gives you members, one by one or in groups. They show up here.' }}
      row={(m) => <Row left={<Avatar name={m.name} url={m.avatarUrl} />} title={m.name ?? 'Member'} sub={m.groups?.length ? m.groups.join(' · ') : `With you since ${formatDay(dayOf(m.assignedAt))}`} onPress={() => router.push({ pathname: '/members/plans', params: { memberId: m.memberId, name: m.name ?? '' } })} />}
    />
  )
}
