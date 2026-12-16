import { router } from 'expo-router'
import { Dumbbell, Plus, Salad } from 'lucide-react-native'
import { useState } from 'react'

import { useTemplates } from '@/api/training'
import type { PlanKind } from '@/api/types'
import { Chips } from '@/components/Form'
import { ListScreen } from '@/components/Screen'
import { Row, RowIcon } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { plural } from '@/lib/format'
import { useGymId } from '@/state/current'

export const KINDS: { value: PlanKind; label: string }[] = [{ value: 'WORKOUT', label: 'Workouts' }, { value: 'DIET', label: 'Diets' }]
export const itemsText = (kind: PlanKind, n: number) => plural(n, kind === 'WORKOUT' ? 'exercise' : 'meal')

/** Templates shared by the owner and the trainers of the gym. */
export function TemplateList({ back }: { back?: boolean }) {
  const [kind, setKind] = useState<PlanKind>('WORKOUT')
  const list = useTemplates(useGymId(), kind)
  const icon = kind === 'WORKOUT' ? Dumbbell : Salad
  return (
    <ListScreen
      back={back} title="Plan templates" sub="Write once, send to many members." list={list} keyOf={(t) => t.templateId}
      top={<>
        <AccessBanner />
        <Chips wrap label="Kind" value={kind} onChange={setKind} options={KINDS} />
        <WriteButton label={kind === 'WORKOUT' ? 'New workout' : 'New diet'} icon={Plus} onPress={() => router.push({ pathname: '/templates/edit', params: { kind } })} />
      </>}
      empty={{ icon, title: kind === 'WORKOUT' ? 'No workouts yet' : 'No diets yet', text: 'Templates are shared with everyone in your gym team.' }}
      row={(t) => <Row left={<RowIcon icon={icon} tone={kind === 'WORKOUT' ? 'sun' : 'sky'} />} title={t.title} sub={`${itemsText(t.kind, t.itemCount)} · ${t.createdBy.name ?? 'Team'}`} onPress={() => router.push({ pathname: '/templates/view', params: { kind, id: t.templateId } })} />}
    />
  )
}
