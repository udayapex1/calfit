import type { ReactNode } from 'react'
import { View } from 'react-native'

import type { Exercise, Meal } from '@/api/types'
import { Field, useForm } from '@/components/Form'
import { Sheet } from '@/components/Sheet'
import { Button } from '@/components/ui'
import { oneLine, parseIntIn } from '@/lib/format'
import { grams, longText, maxLength, optional, reps, text, whole } from '@/lib/validate'

interface EditorProps<T> { item: T | null; day: string | null; onSave: (item: T) => void; onRemove?: () => void; onClose: () => void }
const Pair = ({ children }: { children: [ReactNode, ReactNode] }) => <View style={{ flexDirection: 'row', gap: 12 }}><View style={{ flex: 1 }}>{children[0]}</View><View style={{ flex: 1 }}>{children[1]}</View></View>
const num = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n))
const orNull = (v: string) => (v.trim() ? Number(v) : null)

export function ExerciseSheet({ item, day, onSave, onRemove, onClose }: EditorProps<Exercise>) {
  const form = useForm(
    { exerciseName: item?.exerciseName ?? '', sets: num(item?.sets ?? 3), reps: item?.reps ?? '10', restSeconds: num(item ? item.restSeconds : 60), dayLabel: item?.dayLabel ?? day ?? 'Day 1', notes: item?.notes ?? '' },
    { exerciseName: text('the exercise', 1, 80), sets: whole(1, 20), reps, restSeconds: optional(whole(0, 600)), dayLabel: text('the day', 1, 30), notes: maxLength(300) },
  )
  const save = () => {
    const v = form.values, sets = parseIntIn(v.sets, 1, 20)
    if (!form.validate() || sets === null) return
    onSave({ exerciseName: oneLine(v.exerciseName), sets, reps: v.reps.trim(), restSeconds: orNull(v.restSeconds), dayLabel: oneLine(v.dayLabel), notes: v.notes.trim() || null })
  }
  return (
    <Sheet open onClose={onClose} title={item ? 'Edit exercise' : 'Add exercise'}>
      <Field label="Exercise" required {...form.bind('exerciseName')} maxLength={80} placeholder="Bench press" autoCapitalize="sentences" />
      <Pair><Field label="Sets" required {...form.bind('sets')} keyboardType="number-pad" maxLength={2} /><Field label="Reps" required {...form.bind('reps')} keyboardType="numbers-and-punctuation" maxLength={7} hint="10 or 8-12" /></Pair>
      <Pair><Field label="Rest in seconds" {...form.bind('restSeconds')} keyboardType="number-pad" maxLength={3} /><Field label="Day" required {...form.bind('dayLabel')} maxLength={30} hint="Day 1, Push day" /></Pair>
      <Field label="Notes" {...form.bind('notes')} multiline maxLength={300} style={{ minHeight: 80 }} />
      <Button label={item ? 'Save exercise' : 'Add exercise'} onPress={save} />
      {onRemove && <Button label="Remove" variant="danger" onPress={onRemove} />}
    </Sheet>
  )
}

export function MealSheet({ item, day, onSave, onRemove, onClose }: EditorProps<Meal>) {
  const form = useForm(
    { mealName: item?.mealName ?? '', timeOfDay: item?.timeOfDay ?? '', description: item?.description ?? '', dayLabel: item?.dayLabel ?? day ?? '', calories: num(item?.calories), proteinG: num(item?.proteinG), carbsG: num(item?.carbsG), fatG: num(item?.fatG) },
    { mealName: text('the meal', 1, 40), timeOfDay: maxLength(20), description: longText('what to eat', 500), dayLabel: maxLength(30), calories: optional(whole(0, 10000)), proteinG: optional(grams), carbsG: optional(grams), fatG: optional(grams) },
  )
  const save = () => {
    const v = form.values
    if (!form.validate()) return
    onSave({ mealName: oneLine(v.mealName), timeOfDay: oneLine(v.timeOfDay) || null, description: v.description.trim(), dayLabel: oneLine(v.dayLabel) || null, calories: orNull(v.calories), proteinG: orNull(v.proteinG), carbsG: orNull(v.carbsG), fatG: orNull(v.fatG) })
  }
  return (
    <Sheet open onClose={onClose} title={item ? 'Edit meal' : 'Add meal'}>
      <Pair><Field label="Meal" required {...form.bind('mealName')} maxLength={40} placeholder="Breakfast" autoCapitalize="sentences" /><Field label="Time" {...form.bind('timeOfDay')} maxLength={20} placeholder="08:00" /></Pair>
      <Field label="What to eat" required {...form.bind('description')} multiline maxLength={500} />
      <Pair><Field label="Calories" {...form.bind('calories')} keyboardType="number-pad" maxLength={5} /><Field label="Protein (g)" {...form.bind('proteinG')} keyboardType="decimal-pad" maxLength={6} /></Pair>
      <Pair><Field label="Carbs (g)" {...form.bind('carbsG')} keyboardType="decimal-pad" maxLength={6} /><Field label="Fat (g)" {...form.bind('fatG')} keyboardType="decimal-pad" maxLength={6} /></Pair>
      <Field label="Day" {...form.bind('dayLabel')} maxLength={30} hint="Leave empty for a meal of every day." />
      <Button label={item ? 'Save meal' : 'Add meal'} onPress={save} />
      {onRemove && <Button label="Remove" variant="danger" onPress={onRemove} />}
    </Sheet>
  )
}
