import { useLocalSearchParams } from 'expo-router'
import { ArrowDown, ArrowUp, Plus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { errorText, hasCode } from '@/api/errors'
import { useSaveTemplate, useTemplate, type TemplateInputOf, type TemplateOf } from '@/api/training'
import type { Exercise, Meal, PlanKind } from '@/api/types'
import { Field, useForm } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, Section } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { ExerciseSheet, MealSheet } from '@/features/training/ItemEditors'
import { macros } from '@/features/training/PlanContent'
import { oneLine, plural } from '@/lib/format'
import { maxLength, optional, text, whole } from '@/lib/validate'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const LIMIT = { WORKOUT: 100, DIET: 50 } as const

export default function TemplateEdit() {
  const { kind: k, id } = useLocalSearchParams<{ kind: string; id?: string }>()
  const kind: PlanKind = k === 'DIET' ? 'DIET' : 'WORKOUT'
  const query = useTemplate(useGymId(), kind, id)
  if (!id) return <Editor kind={kind} />
  // Keyed by nothing that changes: a reload in the background must not replace what someone is typing.
  if (query.data) return <Editor kind={kind} id={id} start={query.data} />
  return <Screen back title="Edit template"><Loaded query={query}>{() => null}</Loaded></Screen>
}

/** Null values are left out: the API wants a field missing, not null. */
const dropNull = <T extends object>(x: T) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== null)) as { [K in keyof T]: Exclude<T[K], null> }

function Editor({ kind, id, start }: { kind: PlanKind; id?: string; start?: TemplateOf[PlanKind] }) {
  const workout = kind === 'WORKOUT'
  const form = useForm(
    { title: start?.title ?? '', description: start?.description ?? '', targetCalories: start && 'meals' in start && start.targetCalories !== null ? String(start.targetCalories) : '' },
    { title: text('a title', 3, 80), description: maxLength(1000), targetCalories: optional(whole(0, 10000)) },
  )
  const [items, setItems] = useState<(Exercise | Meal)[]>(start ? ('exercises' in start ? start.exercises : start.meals) : [])
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [dirty, setDirty] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [problem, setProblem] = useState<string>()
  const save = useSaveTemplate(useGymId(), kind, id, {
    onDone: () => { toast(id ? 'Template saved' : 'Template created'); goBack() },
    onFail: (e) => {
      if (form.takeServerErrors(e)) return true
      if (hasCode(e, 'VALIDATION_FAILED', 'TEMPLATE_LIMIT_REACHED', 'TEMPLATE_NOT_EDITABLE')) { setProblem(errorText(e)); return true }
    },
  })
  const change = (next: (Exercise | Meal)[]) => { setItems(next); setDirty(true); setProblem(undefined) }
  const move = (i: number, by: number) => { const next = [...items]; const [x] = next.splice(i, 1); if (x) next.splice(i + by, 0, x); change(next) }
  const put = (item: Exercise | Meal) => { change(editing === 'new' ? [...items, item] : items.map((x, i) => (i === editing ? item : x))); setEditing(null) }
  const submit = () => {
    if (!form.validate()) return
    if (!items.length) return setProblem(workout ? 'Add at least one exercise.' : 'Add at least one meal.')
    const v = form.values
    const base = { title: oneLine(v.title), ...(v.description.trim() ? { description: v.description.trim() } : {}) }
    const body = workout
      ? { ...base, exercises: (items as Exercise[]).map(dropNull) }
      : { ...base, ...(v.targetCalories ? { targetCalories: Number(v.targetCalories) } : {}), meals: (items as Meal[]).map(dropNull) }
    save.mutate(body as TemplateInputOf[PlanKind])
  }
  const typed = form.values.title !== (start?.title ?? '') || form.values.description !== (start?.description ?? '')
  const current = typeof editing === 'number' ? (items[editing] ?? null) : null
  const sheet = { day: items.at(-1)?.dayLabel ?? null, onSave: put, onRemove: typeof editing === 'number' ? () => { change(items.filter((_, i) => i !== editing)); setEditing(null) } : undefined, onClose: () => setEditing(null) }
  return <>
    <Screen title={`${id ? 'Edit' : 'New'} ${workout ? 'workout' : 'diet'}`} right={<Button small variant="light" label="Cancel" onPress={() => (dirty || typed ? setLeaving(true) : goBack())} />} footer={<WriteButton label="Save template" busy={save.isPending} onPress={submit} />}>
      <AccessBanner />
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <Field label="Title" required {...form.bind('title')} maxLength={80} placeholder={workout ? 'Beginner full body' : 'Lean veg 1,800 kcal'} />
      <Field label="Description" {...form.bind('description')} multiline maxLength={1000} />
      {!workout && <Field label="Daily calories" {...form.bind('targetCalories')} keyboardType="number-pad" maxLength={5} />}
      <Section title={items.length ? plural(items.length, workout ? 'exercise' : 'meal') : workout ? 'Exercises' : 'Meals'}>
        {items.map((x, i) => {
          const name = 'exerciseName' in x ? x.exerciseName : x.mealName
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ flex: 1 }}><Row title={name} sub={'exerciseName' in x ? `${x.dayLabel} · ${x.sets} × ${x.reps}` : [x.dayLabel, x.timeOfDay, macros(x)[0]].filter(Boolean).join(' · ') || x.description} chevron={false} onPress={() => setEditing(i)} /></View>
              <IconButton icon={ArrowUp} size={40} label={`Move ${name} up`} disabled={i === 0} onPress={() => move(i, -1)} />
              <IconButton icon={ArrowDown} size={40} label={`Move ${name} down`} disabled={i === items.length - 1} onPress={() => move(i, 1)} />
            </View>
          )
        })}
        {items.length < LIMIT[kind] ? <Button label={workout ? 'Add exercise' : 'Add meal'} icon={Plus} variant="light" onPress={() => setEditing('new')} /> : <Text v="small" c={color.mute}>This is the most a template can hold.</Text>}
      </Section>
      {id && <Text v="small" c={color.mute}>Plans already sent to members do not change.</Text>}
    </Screen>
    {editing !== null && (workout ? <ExerciseSheet key={String(editing)} item={current as Exercise | null} {...sheet} /> : <MealSheet key={String(editing)} item={current as Meal | null} {...sheet} />)}
    <Confirm open={leaving} onClose={() => setLeaving(false)} title="Leave without saving?" text="Your changes to this template are lost." action="Leave" danger onConfirm={goBack} />
  </>
}
