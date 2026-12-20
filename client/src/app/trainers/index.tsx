import { router } from 'expo-router'
import { Dumbbell, Plus } from 'lucide-react-native'

import { useTrainers } from '@/api/training'
import { ListScreen } from '@/components/Screen'
import { Avatar, Row, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { plural } from '@/lib/format'
import { useGymId } from '@/state/current'

export default function Trainers() {
  const list = useTrainers(useGymId())
  return (
    <ListScreen
      back title="Trainers" list={list} keyOf={(t) => t.trainerId} top={<AccessBanner />}
      footer={<WriteButton label="Invite a trainer" icon={Plus} onPress={() => router.push('/trainers/add')} />}
      empty={{ icon: Dumbbell, title: 'No trainers yet', text: 'Trainers write plans and send them to the members you assign to them.' }}
      row={(t) => <Row left={<Avatar name={t.name} url={t.avatarUrl} />} title={t.name ?? 'Trainer'} sub={t.status === 'INVITED' ? 'Has not accepted yet' : plural(t.assignedMembers, 'member')} right={t.status === 'INVITED' ? <Tag tone="lemon" label="Invited" /> : undefined} onPress={() => router.push({ pathname: '/trainers/[id]', params: { id: t.trainerId } })} />}
    />
  )
}
