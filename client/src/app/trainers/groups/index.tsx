import { router } from 'expo-router'
import { Plus, UsersRound } from 'lucide-react-native'

import { useTrainerGroups } from '@/api/training'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Row, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { plural } from '@/lib/format'
import { useGymId } from '@/state/current'
import { color } from '@/theme'

/** Members in named groups, like Morning batch, each given to one trainer. */
export default function Groups() {
  const query = useTrainerGroups(useGymId())
  return (
    <Screen back title="Groups" refreshing={query.isRefetching} onRefresh={() => void query.refetch()}
      footer={<WriteButton label="New group" icon={Plus} onPress={() => router.push('/trainers/groups/new')} />}>
      <AccessBanner />
      <Text c={color.mute}>Put members in groups and give each group a trainer. The trainer sees everyone in their groups and can send them plans.</Text>
      <Loaded query={query} rows={3} height={72}>
        {({ items }) => items.length === 0
          ? <Empty icon={UsersRound} title="No groups yet" text="A group gives many members to one trainer at once. You can add members to it later." />
          : items.map((g) => (
            <Row key={g.groupId} left={<Avatar name={g.trainer?.name ?? g.name} url={g.trainer?.avatarUrl} />} title={g.name}
              sub={g.trainer ? `${g.trainer.name ?? 'Trainer'} · ${plural(g.memberCount, 'member')}` : plural(g.memberCount, 'member')}
              right={g.trainer ? undefined : <Tag tone="lemon" label="No trainer" />}
              onPress={() => router.push({ pathname: '/trainers/groups/[id]', params: { id: g.groupId } })} />
          ))}
      </Loaded>
    </Screen>
  )
}
