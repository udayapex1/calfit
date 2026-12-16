import { router, useLocalSearchParams } from 'expo-router'
import { Flame, Pencil } from 'lucide-react-native'
import { useState } from 'react'

import { useMe } from '@/api/auth'
import { useDeleteTemplate, useTemplate } from '@/api/training'
import type { PlanKind } from '@/api/types'
import { goBack, Screen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Tag } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { Exercises, Meals } from '@/features/training/PlanContent'
import { agoInline } from '@/lib/dates'
import { useCurrent } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function TemplateView() {
  const { kind: k, id = '' } = useLocalSearchParams<{ kind: string; id: string }>()
  const kind: PlanKind = k === 'DIET' ? 'DIET' : 'WORKOUT'
  const current = useCurrent()
  const gymId = current?.gymId ?? ''
  const { data: me } = useMe()
  const [deleting, setDeleting] = useState(false)
  const remove = useDeleteTemplate(gymId, kind, () => { setDeleting(false); toast('Template deleted'); goBack() })
  const query = useTemplate(gymId, kind, id)
  const t = query.data
  // Trainers change only their own templates; the owner changes all.
  const mine = current?.role === 'OWNER' || t?.createdBy.userId === me?.id
  return <>
    <Screen
      back title={t?.title} sub={t && `${t.createdBy.name ?? 'Team'} · changed ${agoInline(t.updatedAt)}`} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}
      footer={t && mine && <WriteButton label="Edit" icon={Pencil} onPress={() => router.push({ pathname: '/templates/edit', params: { kind, id } })} />}
    >
      <AccessBanner />
      <Loaded query={query}>
        {(x) => <>
          {!mine && <Text v="small" c={color.mute}>Only {x.createdBy.name ?? 'its author'} or the owner can change this template. You can still send it.</Text>}
          {!!x.description && <Text>{x.description}</Text>}
          {'exercises' in x ? <Exercises items={x.exercises} /> : <>{x.targetCalories !== null && <Tag tone="sky" icon={Flame} label={`Daily target ${x.targetCalories} kcal`} />}<Meals items={x.meals} /></>}
          {mine && <WriteButton label="Delete template" variant="danger" onPress={() => setDeleting(true)} />}
        </>}
      </Loaded>
    </Screen>
    <Confirm open={deleting} onClose={() => setDeleting(false)} title="Delete this template?" text="Plans already sent to members do not change." action="Delete" danger busy={remove.isPending} onConfirm={() => remove.mutate(id)} />
  </>
}
