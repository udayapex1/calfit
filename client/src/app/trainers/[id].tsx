import { router, useLocalSearchParams } from 'expo-router'
import { Mail, Phone, UserMinus, UserPlus, Users, UsersRound } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useAssignMember, useRemoveTrainer, useResendInvite, useTrainerMembers, useTrainers, useUnassignMember } from '@/api/training'
import { goBack, ListScreen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, IconButton, Row, RowIcon, Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { MemberPicker } from '@/features/members/common'
import { call } from '@/lib/contact'
import { formatPhone, plural } from '@/lib/format'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function TrainerScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const gymId = useGymId()
  const { canWrite } = useAccess()
  // There is no route for one trainer, so the list is the source.
  const trainer = useTrainers(gymId).items.find((t) => t.trainerId === id)
  const list = useTrainerMembers(gymId, id)
  const [picking, setPicking] = useState(false)
  const [removing, setRemoving] = useState(false)
  const assign = useAssignMember(gymId, id, () => { setPicking(false); toast('Member assigned') })
  const unassign = useUnassignMember(gymId, id, () => toast('Member unassigned'))
  const remove = useRemoveTrainer(gymId, () => { setRemoving(false); toast('Trainer removed'); goBack() })
  const resend = useResendInvite(gymId, () => toast('Invitation sent again'))
  const active = trainer?.status === 'ACTIVE'
  const invited = trainer?.status === 'INVITED'
  const contact = [trainer?.email, trainer?.phone ? formatPhone(trainer.phone) : trainer?.phoneMasked].filter(Boolean).join(' · ')
  return <>
    <ListScreen
      back list={list} keyOf={(m) => m.memberId}
      top={<>
        <AccessBanner />
        {trainer && (
          <Card tone="sun" style={{ gap: 14, borderRadius: 32 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar name={trainer.name} url={trainer.avatarUrl} size={60} ring />
              <View style={{ flex: 1 }}><Text v="heading">{trainer.name}</Text>{!!contact && <Text v="small" c={color.inkSoft}>{contact}</Text>}</View>
              {!active && <Tag tone="lemon" label="Invited" />}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {invited && (!!trainer.email || trainer.registered) && <Button small variant="light" icon={Mail} label="Send again" disabled={!canWrite} busy={resend.isPending} onPress={() => resend.mutate(id)} />}
              {!!trainer.phone && <Button small variant="light" icon={Phone} label="Call" onPress={() => void call(trainer.phone as string)} />}
              <Button small variant="soft" label="Remove trainer" disabled={!canWrite} onPress={() => setRemoving(true)} />
            </View>
          </Card>
        )}
        <Text v="heading">{plural(trainer?.assignedMembers ?? list.items.length, 'member')}</Text>
        {active ? <>
          <WriteButton label="Assign a member" icon={UserPlus} onPress={() => setPicking(true)} />
          <Row left={<RowIcon icon={UsersRound} />} title="Give a whole group" sub="Groups like Morning batch, each with a trainer" onPress={() => router.push('/trainers/groups')} />
        </> : trainer && <Text c={color.mute}>{invited ? `${trainer.registered ? 'They have the invitation in the app.' : trainer.email ? 'We emailed the invitation. They sign in to CALFIT with Google using that address.' : 'They see the invitation when they sign in to CALFIT with this mobile number.'} You can assign members once they accept.` : 'This trainer was removed.'}</Text>}
      </>}
      empty={{ icon: Users, title: 'No members assigned', text: 'A member can have more than one trainer.' }}
      row={(m) => <Row left={<Avatar name={m.name} url={m.avatarUrl} />} title={m.name ?? 'Member'} sub={m.groups.length ? `In ${m.groups.join(', ')}` : m.username ? `@${m.username}` : undefined}
        right={m.direct ? <IconButton icon={UserMinus} size={42} tone="soft" label={`Unassign ${m.name}`} disabled={!canWrite || unassign.isPending} onPress={() => unassign.mutate(m.memberId)} /> : undefined} />}
    />
    <MemberPicker open={picking} onClose={() => setPicking(false)} title="Assign a member" busy={assign.isPending} exclude={new Set(list.items.map((m) => m.memberId))} onPick={(m) => assign.mutate(m.memberId)} />
    <Confirm open={removing} onClose={() => setRemoving(false)} title={`Remove ${trainer?.name ?? 'this trainer'}?`} text="They lose access and their members are unassigned. Templates they wrote and plans they sent are kept." action="Remove" danger busy={remove.isPending} onConfirm={() => remove.mutate(id)} />
  </>
}
