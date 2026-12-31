import { router } from 'expo-router'
import { useState } from 'react'

import { useCreateGroup, useTrainers } from '@/api/training'
import { Chips, Field, useForm } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { oneLine } from '@/lib/format'
import { text } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function NewGroup() {
  const gymId = useGymId()
  const trainers = useTrainers(gymId, 'ACTIVE')
  const [trainerId, setTrainerId] = useState('')
  const form = useForm({ name: '' }, { name: text('a name for the group', 2, 40) })
  const make = useCreateGroup(gymId, {
    onDone: (g) => { toast(`${g.name} is ready`); router.replace({ pathname: '/trainers/groups/[id]', params: { id: g.groupId } }) },
    onFail: (e) => form.takeServerErrors(e),
  })
  const options = [{ value: '', label: 'No trainer for now' }, ...trainers.items.map((t) => ({ value: t.trainerId, label: t.name ?? 'Trainer' }))]
  return (
    <Screen back title="New group" footer={<WriteButton label="Make the group" busy={make.isPending} onPress={() => { if (form.validate()) make.mutate({ name: oneLine(form.values.name), trainerId: trainerId || null }) }} />}>
      <AccessBanner />
      <Field label="Name" required {...form.bind('name')} autoCapitalize="words" maxLength={40} placeholder="Morning batch" />
      <Text v="label">Trainer</Text>
      <Chips label="Trainer" options={options} value={trainerId} onChange={setTrainerId} wrap />
      {!trainers.isPending && !trainers.items.length && <Text v="small" c={color.mute}>No trainer has accepted yet. You can choose one later.</Text>}
      <Text v="small" c={color.mute}>You add members on the next screen.</Text>
    </Screen>
  )
}
