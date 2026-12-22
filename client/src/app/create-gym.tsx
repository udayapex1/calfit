import { useState } from 'react'

import { refreshMe } from '@/api/auth'
import { errorText, hasCode } from '@/api/errors'
import { addGymPhoto, MAX_GYM_PHOTOS, useCreateGym } from '@/api/gyms'
import type { Gym } from '@/api/types'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card } from '@/components/ui'
import { GymFields, useGymForm } from '@/features/gym/GymForm'
import { PhotoGrid } from '@/features/gym/GymPhotos'
import { PhotoButtons } from '@/features/photos/PhotoButtons'
import type { PickedPhoto } from '@/features/photos/photo'
import { color } from '@/theme'
import { openWorkspace } from '@/state/current'
import { toast } from '@/state/toast'

export default function CreateGym() {
  const g = useGymForm()
  const [problem, setProblem] = useState<string>()
  const [photos, setPhotos] = useState<(PickedPhoto & { key: string })[]>([])
  const [uploading, setUploading] = useState<string>()
  // The gym has to exist before its photos can be saved. A photo that fails can be added again later.
  const finish = async (gym: Gym) => {
    let failed = 0
    for (const [i, p] of photos.entries()) {
      setUploading(`Uploading photo ${i + 1} of ${photos.length}`)
      try { await addGymPhoto(gym.id, p) } catch { failed += 1 }
    }
    setUploading(undefined)
    toast(failed ? `${gym.name} is ready. ${failed} photo${failed > 1 ? 's' : ''} did not upload: add again under Gym details.` : `${gym.name} is ready`)
    void refreshMe().finally(() => openWorkspace({ gymId: gym.id, role: 'OWNER' }))
  }
  const create = useCreateGym({
    onDone: (gym) => { void finish(gym) },
    onFail: (e) => {
      if (hasCode(e, 'GYM_LIMIT_REACHED', 'GYM_OWNER_MUST_BE_ADULT')) { setProblem(errorText(e)); return true }
      return g.form.takeServerErrors(e)
    },
  })
  const submit = () => { const body = g.input(); if (body) create.mutate(body) }
  return (
    <Screen back title="Create your gym" sub="Free for 2 months. You can change all of this later." footer={<Button label={uploading ?? 'Create gym'} busy={create.isPending || !!uploading} onPress={submit} />}>
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <GymFields g={g} />
      <Card style={{ gap: 12 }}>
        <Text v="heading">Gym photos</Text>
        <Text v="small" c={color.mute}>Optional. Up to {MAX_GYM_PHOTOS}: the floor, machines, the front. People see them before they join. You can add them later too.</Text>
        <PhotoGrid photos={photos.map((p) => ({ key: p.key, uri: p.uri }))} onRemove={(key) => setPhotos((list) => list.filter((p) => p.key !== key))} />
        {photos.length < MAX_GYM_PHOTOS && <PhotoButtons onPicked={(p) => setPhotos((list) => [...list, { ...p, key: `${Date.now()}-${list.length}` }].slice(0, MAX_GYM_PHOTOS))} />}
      </Card>
    </Screen>
  )
}
