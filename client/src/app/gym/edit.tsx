import { useEditGym, useGym } from '@/api/gyms'
import type { Gym } from '@/api/types'
import { goBack, Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { GymFields, useGymForm } from '@/features/gym/GymForm'
import { GymPhotoEditor } from '@/features/gym/GymPhotos'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'

export default function EditGym() {
  const query = useGym(useGymId())
  if (query.data) return <Edit gym={query.data} />
  return <Screen back title="Gym details"><Loaded query={query}>{() => null}</Loaded></Screen>
}

function Edit({ gym }: { gym: Gym }) {
  const g = useGymForm(gym)
  const save = useEditGym(gym.id, { onDone: () => { toast('Gym saved'); goBack() }, onFail: g.form.takeServerErrors })
  const submit = () => {
    const next = g.input()
    if (!next) return
    // Only what changed, so two people editing do not undo each other.
    const same = (a: unknown, b: unknown) => JSON.stringify(a || null) === JSON.stringify(b || null)
    const old: Record<string, unknown> = { ...gym, timings: gym.timings ?? {} }
    const change = Object.fromEntries(Object.entries(next).filter(([k, v]) => !same(v, old[k])))
    // The API wants both coordinates together.
    if ('latitude' in change || 'longitude' in change) Object.assign(change, { latitude: next.latitude, longitude: next.longitude })
    if (Object.keys(change).length) save.mutate(change)
    else goBack()
  }
  return (
    <Screen back title="Gym details" footer={<WriteButton label="Save" busy={save.isPending} onPress={submit} />}>
      <AccessBanner />
      <GymPhotoEditor gymId={gym.id} photos={gym.photos ?? []} />
      <GymFields g={g} />
    </Screen>
  )
}
