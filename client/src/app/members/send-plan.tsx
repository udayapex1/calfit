import { router, useLocalSearchParams } from 'expo-router'
import { Check, Dumbbell, Plus, Salad, X } from 'lucide-react-native'
import { useState } from 'react'

import { errorText, hasCode } from '@/api/errors'
import { useSendPlans, useTemplates } from '@/api/training'
import type { PlanKind, TemplateSummary } from '@/api/types'
import { DateField } from '@/components/DateField'
import { Field } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { ErrorState, Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Section } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { itemsText } from '@/features/training/TemplateList'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

function TemplatePicker({ kind, gymId, value, onChange }: { kind: PlanKind; gymId: string; value: TemplateSummary | null; onChange: (t: TemplateSummary | null) => void }) {
  const [open, setOpen] = useState(false)
  const list = useTemplates(gymId, kind)
  const icon = kind === 'WORKOUT' ? Dumbbell : Salad
  const name = kind === 'WORKOUT' ? 'workout' : 'diet'
  return <>
    <Row
      tone={value ? (kind === 'WORKOUT' ? 'sun' : 'sky') : 'white'} left={<RowIcon icon={icon} tone={value ? 'white' : 'app'} />}
      title={value?.title ?? `Choose a ${name}`} sub={value ? itemsText(kind, value.itemCount) : 'Optional'} onPress={() => setOpen(true)} chevron={!value}
      actions={value ? <IconButton icon={X} size={40} tone="soft" label={`Remove the ${name}`} onPress={() => onChange(null)} /> : undefined}
    />
    <Sheet open={open} onClose={() => setOpen(false)} title={`Choose a ${name}`}>
      {list.isPending ? <Loading /> : list.error && !list.items.length ? <ErrorState error={list.error} onRetry={list.refetch} />
        : list.items.length ? list.items.map((t) => <Row key={t.templateId} title={t.title} sub={`${itemsText(kind, t.itemCount)} · ${t.createdBy.name ?? 'Team'}`} chevron={false} right={t.templateId === value?.templateId ? <Check size={20} color={color.ink} strokeWidth={3} /> : undefined} onPress={() => { onChange(t); setOpen(false) }} />)
          : <Text c={color.mute}>There are no {name} templates in this gym yet.</Text>}
      {list.hasNextPage && <Button small variant="light" label="Show more" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />}
      <Button label={`Write a new ${name}`} variant="light" icon={Plus} onPress={() => { setOpen(false); router.push({ pathname: '/templates/edit', params: { kind } }) }} />
    </Sheet>
  </>
}

export default function SendPlan() {
  const { memberId = '', name } = useLocalSearchParams<{ memberId: string; name?: string }>()
  const gymId = useGymId()
  const [workout, setWorkout] = useState<TemplateSummary | null>(null)
  const [diet, setDiet] = useState<TemplateSummary | null>(null)
  const [note, setNote] = useState('')
  const [start, setStart] = useState<string | null>(null)
  const [end, setEnd] = useState<string | null>(null)
  const [problem, setProblem] = useState<string>()
  const send = useSendPlans(gymId, memberId, {
    onDone: () => { toast(`Sent to ${name || 'the member'}`); goBack() },
    onFail: (e) => { if (hasCode(e, 'MEMBER_NOT_ACTIVE', 'MEMBER_NOT_ASSIGNED', 'TEMPLATE_NOT_FOUND')) { setProblem(errorText(e)); return true } },
  })
  const submit = () => {
    if (!workout && !diet) return setProblem('Choose a workout, a diet, or both.')
    setProblem(undefined)
    send.mutate({
      ...(workout ? { workoutTemplateId: workout.templateId } : {}), ...(diet ? { dietTemplateId: diet.templateId } : {}),
      ...(note.trim() ? { note: note.trim() } : {}), ...(start ? { startDate: start } : {}), ...(end ? { endDate: end } : {}),
    })
  }
  return (
    <Screen back title="Send a plan" sub={name ? `To ${name}` : undefined} footer={<WriteButton label="Send" busy={send.isPending} onPress={submit} />}>
      <AccessBanner />
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <Section title="Plan">
        <TemplatePicker kind="WORKOUT" gymId={gymId} value={workout} onChange={setWorkout} />
        <TemplatePicker kind="DIET" gymId={gymId} value={diet} onChange={setDiet} />
        <Text v="small" c={color.mute}>A new plan replaces the current one of the same kind.</Text>
      </Section>
      <Field label="Note" value={note} onChangeText={setNote} multiline maxLength={1000} placeholder="Start light. Message me after week 1." />
      <DateField label="Starts on" optional empty="No start date" value={start} onChange={(d) => { setStart(d); if (d && end && end < d) setEnd(null) }} />
      <DateField label="Ends on" optional empty="No end date" value={end} min={start ?? undefined} onChange={setEnd} />
    </Screen>
  )
}
