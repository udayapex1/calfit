import { router } from 'expo-router'
import { Dumbbell, Plus, UsersRound } from 'lucide-react-native'

import { useTrainerGroups, useTrainers } from '@/api/training'
import { ListScreen } from '@/components/Screen'
import { Avatar, Row, RowIcon, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { plural } from '@/lib/format'
import { useGymId } from '@/state/current'

export default function Trainers() {
  const gymId = useGymId()
  const list = useTrainers(gymId)
  const groups = useTrainerGroups(gymId).data?.items
  return (
    <ListScreen
      back title="Trainers" list={list} keyOf={(t) => t.trainerId} top={<>
        <AccessBanner />
        <Row left={<RowIcon icon={UsersRound} tone="lav" />} title="Groups" sub={groups?.length ? plural(groups.length, 'group') : 'Give many members to a trainer at once'} onPress={() => router.push('/trainers/groups')} />
      </>}
      footer={<WriteButton label="Invite a trainer" icon={Plus} onPress={() => router.push('/trainers/add')} />}
      empty={{ icon: Dumbbell, title: 'No trainers yet', text: 'Trainers write plans and send them to the members you assign to them.' }}
      row={(t) => <Row left={<Avatar name={t.name} url={t.avatarUrl} />} title={t.name ?? 'Trainer'} sub={t.status === 'INVITED' ? 'Has not accepted yet' : plural(t.assignedMembers, 'member')} right={t.status === 'INVITED' ? <Tag tone="lemon" label="Invited" /> : undefined} onPress={() => router.push({ pathname: '/trainers/[id]', params: { id: t.trainerId } })} />}
    />
  )
}
