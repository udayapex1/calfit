import { useLocalSearchParams } from 'expo-router'
import { Pencil, Trash2, UserMinus, UserPlus, Users } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useAddToGroup, useDeleteGroup, useGroupMembers, useTakeOutOfGroup, useTrainerGroups, useTrainers, useUpdateGroup } from '@/api/training'
import { Field } from '@/components/Form'
import { goBack, ListScreen } from '@/components/Screen'
import { Confirm, Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, IconButton, Row } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { MemberPicker } from '@/features/members/common'
import { oneLine, plural } from '@/lib/format'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function GroupScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const gymId = useGymId()
  const { canWrite } = useAccess()
  // There is no route for one group, so the list is the source.
  const group = useTrainerGroups(gymId).data?.items.find((g) => g.groupId === id)
  const list = useGroupMembers(gymId, id)
  const [picking, setPicking] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const update = useUpdateGroup(gymId, id, () => { setRenaming(false); setChoosing(false); toast('Saved') })
  const add = useAddToGroup(gymId, id, (r) => { setPicking(false); toast(r.added ? 'Added to the group' : 'Already in the group') })
  const takeOut = useTakeOutOfGroup(gymId, id, () => toast('Taken out of the group'))
  const remove = useDeleteGroup(gymId, id, () => { setDeleting(false); toast('Group deleted'); goBack() })
  return <>
    <ListScreen
      back list={list} keyOf={(m) => m.memberId}
      top={<>
        <AccessBanner />
        {group && (
          <Card tone="lav" style={{ gap: 14, borderRadius: 32 }}>
            <View>
              <Text v="heading">{group.name}</Text>
              <Text v="small" c={color.inkSoft}>{plural(group.memberCount, 'member')}</Text>
            </View>
            <Row tone="white" left={<Avatar name={group.trainer?.name ?? '?'} url={group.trainer?.avatarUrl} />} title={group.trainer ? (group.trainer.name ?? 'Trainer') : 'No trainer yet'}
              sub={group.trainer ? 'Sees everyone in this group' : 'Choose one so they can see these members'} onPress={canWrite ? () => setChoosing(true) : undefined} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small variant="light" icon={Pencil} label="Rename" disabled={!canWrite} onPress={() => setRenaming(true)} />
              <Button small variant="soft" icon={Trash2} label="Delete" disabled={!canWrite} onPress={() => setDeleting(true)} />
            </View>
          </Card>
        )}
        <WriteButton label="Add a member" icon={UserPlus} onPress={() => setPicking(true)} />
      </>}
      empty={{ icon: Users, title: 'No members in this group', text: 'Add members. Their trainer sees them in the app straight away.' }}
      row={(m) => <Row left={<Avatar name={m.name} url={m.avatarUrl} />} title={m.name ?? 'Member'} sub={m.username ? `@${m.username}` : undefined}
        right={<IconButton icon={UserMinus} size={42} tone="soft" label={`Take ${m.name ?? 'member'} out`} disabled={!canWrite || takeOut.isPending} onPress={() => takeOut.mutate(m.memberId)} />} />}
    />
    <MemberPicker open={picking} onClose={() => setPicking(false)} title="Add to the group" busy={add.isPending} exclude={new Set(list.items.map((m) => m.memberId))} onPick={(m) => add.mutate(m.memberId)} />
    <TrainerSheet open={choosing} onClose={() => setChoosing(false)} current={group?.trainer?.trainerId ?? null} busy={update.isPending} onPick={(trainerId) => update.mutate({ trainerId })} />
    {group && <RenameSheet open={renaming} onClose={() => setRenaming(false)} name={group.name} busy={update.isPending} onSave={(name) => update.mutate({ name })} />}
    <Confirm open={deleting} onClose={() => setDeleting(false)} title={`Delete ${group?.name ?? 'this group'}?`} danger action="Delete" busy={remove.isPending} onConfirm={() => remove.mutate()}
      text="The members stay in your gym and keep their plans. The trainer stops seeing those who were only in this group." />
  </>
}

function TrainerSheet({ open, onClose, current, busy, onPick }: { open: boolean; onClose: () => void; current: string | null; busy: boolean; onPick: (trainerId: string | null) => void }) {
  const trainers = useTrainers(useGymId(), 'ACTIVE')
  return (
    <Sheet open={open} onClose={onClose} title="Trainer for this group">
      {trainers.items.map((t) => <Row key={t.trainerId} left={<Avatar name={t.name} url={t.avatarUrl} />} title={t.name ?? 'Trainer'} selected={t.trainerId === current} disabled={busy} onPress={() => onPick(t.trainerId)} />)}
      {!trainers.isPending && !trainers.items.length && <Text c={color.mute}>No trainer has accepted an invitation yet.</Text>}
      <Row title="No trainer for now" selected={current === null} disabled={busy} onPress={() => onPick(null)} />
    </Sheet>
  )
}

function RenameSheet({ open, onClose, name, busy, onSave }: { open: boolean; onClose: () => void; name: string; busy: boolean; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name)
  const ok = oneLine(value).length >= 2
  return (
    <Sheet open={open} onClose={onClose} title="Rename the group">
      <Field label="Name" value={value} onChangeText={setValue} autoCapitalize="words" maxLength={40} />
      <Button label="Save" busy={busy} disabled={!ok} onPress={() => onSave(oneLine(value))} />
    </Sheet>
  )
}
