import { useState } from 'react'

import { refreshMe } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import { useCreateGym } from '@/api/gyms'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { GymFields, useGymForm } from '@/features/gym/GymForm'
import { openWorkspace } from '@/state/current'
import { toast } from '@/state/toast'

export default function CreateGym() {
  const g = useGymForm()
  const [problem, setProblem] = useState<string>()
  const create = useCreateGym({
    onDone: (gym) => { toast(`${gym.name} is ready`); void refreshMe().finally(() => openWorkspace({ gymId: gym.id, role: 'OWNER' })) },
    onFail: (e) => {
      if (hasCode(e, 'GYM_LIMIT_REACHED', 'GYM_OWNER_MUST_BE_ADULT')) { setProblem(errorText(e)); return true }
      return g.form.takeServerErrors(e)
    },
  })
  const submit = () => { const body = g.input(); if (body) create.mutate(body) }
  return (
    <Screen back title="Create your gym" sub="Free for 2 months. You can change all of this later." footer={<Button label="Create gym" busy={create.isPending} onPress={submit} />}>
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <GymFields g={g} />
    </Screen>
  )
}
