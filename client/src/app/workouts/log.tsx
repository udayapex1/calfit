import { router } from 'expo-router'
import { Plus, Share2, Trash2, Trophy, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

import type { WorkoutSaved } from '@/api/types'
import { useExercises, useLogWorkout } from '@/api/workouts'
import { Confetti } from '@/components/Confetti'
import { Chips, Field } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Confirm, Sheet } from '@/components/Sheet'
import { Loaded, Loading } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Section, Split, Stat } from '@/components/ui'
import { addDays, relativeDay, todayIST } from '@/lib/dates'
import { oneLine, plural } from '@/lib/format'
import { emptyDraft, kg, parseKg, parseReps, readSets, setText, volume, type Draft, type DraftExercise, type DraftSet } from '@/lib/workout'
import { useGymId } from '@/state/current'
import { clearDraft, readDraft, saveDraft } from '@/state/workout-draft'
import { color, font, radius } from '@/theme'

const MAX = 20 // exercises in a workout, and sets in an exercise

export default function LogWorkout() {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saved, setSaved] = useState<WorkoutSaved | null>(null)
  // A draft from another day keeps its sets but is about that day, so its date stays too unless it is too old to pick.
  useEffect(() => { void readDraft().then((d) => setDraft(d?.exercises.length ? { ...d, day: d.day < addDays(todayIST(), -6) ? todayIST() : d.day } : emptyDraft())) }, [])
  if (saved) return <Saved result={saved} />
  if (!draft) return <Screen back title="Log workout"><Loading /></Screen>
  return <Editor start={draft} onSaved={setSaved} />
}

function Editor({ start, onSaved }: { start: Draft; onSaved: (r: WorkoutSaved) => void }) {
  const gymId = useGymId()
  const [draft, setDraft] = useState(start)
  const [adding, setAdding] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [tried, setTried] = useState(false)
  const [problem, setProblem] = useState<string>()
  const log = useLogWorkout(gymId, (r) => { void clearDraft(); onSaved(r) })
  const change = (next: Partial<Draft>) => { const d = { ...draft, ...next }; setDraft(d); setProblem(undefined); void saveDraft(d) }
  const putExercise = (i: number, e: DraftExercise | null) => change({ exercises: e ? draft.exercises.map((x, n) => (n === i ? e : x)) : draft.exercises.filter((_, n) => n !== i) })
  const today = todayIST()
  const read = draft.exercises.map((e) => ({ ...e, ...readSets(e.sets) }))
  const total = volume(read.flatMap((e) => e.sets))

  const submit = () => {
    setTried(true)
    const used = read.filter((e) => e.sets.length)
    if (read.some((e) => e.bad.length)) return setProblem('Check the marked sets: reps from 1 to 100, weight up to 1,000 kg.')
    if (!used.length) return setProblem('Add an exercise with at least one set.')
    const title = oneLine(draft.title)
    log.mutate({
      id: draft.id, loggedOn: draft.day, ...(gymId ? { gymId } : {}), ...(title ? { title } : {}),
      exercises: used.map((e) => ({ ...(e.key ? { exercise: e.key as never } : { name: e.name }), sets: e.sets })),
    })
  }
  return <>
    <Screen
      back title="Log workout"
      right={draft.exercises.length ? <IconButton icon={Trash2} label="Discard this workout" onPress={() => setDiscarding(true)} /> : undefined}
      footer={<Button label={total ? `Save · ${kg(total)}` : 'Save workout'} busy={log.isPending} onPress={submit} />}
    >
      {!!problem && <Card tone="danger"><Text v="label" accessibilityLiveRegion="polite">{problem}</Text></Card>}
      <Chips label="Day" value={draft.day} onChange={(day) => change({ day })} options={Array.from({ length: 7 }, (_, i) => addDays(today, -i)).map((d) => ({ value: d, label: relativeDay(d) }))} />
      {draft.exercises.map((e, i) => <ExerciseCard key={i} exercise={e} tried={tried} onChange={(next) => putExercise(i, next)} />)}
      {draft.exercises.length < MAX && <Button label="Add exercise" icon={Plus} variant="light" onPress={() => setAdding(true)} />}
      <Field label="Name this workout" value={draft.title} onChangeText={(title) => change({ title })} maxLength={60} placeholder="Push day" hint="Optional." />
      <Text v="small" c={color.mute}>Leave the weight empty for bodyweight sets. Your best set of a listed exercise shows on your gym's leaderboard, unless your profile is private.</Text>
    </Screen>
    {adding && <PickExercise onClose={() => setAdding(false)} onPick={(key, name) => { change({ exercises: [...draft.exercises, { key, name, sets: [{ kg: '', reps: '' }] }] }); setAdding(false) }} />}
    <Confirm open={discarding} onClose={() => setDiscarding(false)} title="Discard this workout?" text="The sets you typed are lost." action="Discard" danger onConfirm={() => { void clearDraft(); goBack() }} />
  </>
}

function ExerciseCard({ exercise, tried, onChange }: { exercise: DraftExercise; tried: boolean; onChange: (e: DraftExercise | null) => void }) {
  const { sets } = exercise
  const put = (i: number, set: Partial<DraftSet>) => onChange({ ...exercise, sets: sets.map((s, n) => (n === i ? { ...s, ...set } : s)) })
  return (
    <Card style={{ gap: 10, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text v="heading" style={{ flex: 1 }}>{exercise.name}</Text>
        <IconButton icon={X} size={40} label={`Remove ${exercise.name}`} onPress={() => onChange(null)} />
      </View>
      {sets.map((set, i) => {
        const started = tried && !!(set.kg.trim() || set.reps.trim())
        return (
          <View key={i} style={s.set}>
            <Text v="label" num c={color.mute} style={{ width: 20 }}>{i + 1}</Text>
            <NumberBox unit="kg" label={`${exercise.name}, set ${i + 1}, weight in kg`} value={set.kg} bad={started && parseKg(set.kg) === null} decimal onChange={(v) => put(i, { kg: v })} />
            <NumberBox unit="reps" label={`${exercise.name}, set ${i + 1}, reps`} value={set.reps} bad={started && parseReps(set.reps) === null} onChange={(v) => put(i, { reps: v })} />
            <IconButton icon={X} size={36} tone="soft" label={`Remove set ${i + 1}`} disabled={sets.length === 1} onPress={() => onChange({ ...exercise, sets: sets.filter((_, n) => n !== i) })} />
          </View>
        )
      })}
      {/* The next set is usually the same weight. */}
      {sets.length < MAX && <Button small variant="soft" label="Add set" icon={Plus} onPress={() => onChange({ ...exercise, sets: [...sets, { ...(sets.at(-1) ?? { kg: '', reps: '' }) }] })} />}
    </Card>
  )
}

function NumberBox({ unit, label, value, bad, decimal, onChange }: { unit: string; label: string; value: string; bad: boolean; decimal?: boolean; onChange: (v: string) => void }) {
  return (
    <View style={[s.box, bad && { borderColor: color.danger }]}>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} maxLength={decimal ? 7 : 3} selectTextOnFocus placeholder="0" placeholderTextColor="#7A7A84" cursorColor={color.ink} maxFontSizeMultiplier={1.4} style={s.input} />
      <Text v="small" c={color.mute}>{unit}</Text>
    </View>
  )
}

function PickExercise({ onPick, onClose }: { onPick: (key: string | null, name: string) => void; onClose: () => void }) {
  const query = useExercises()
  const [own, setOwn] = useState('')
  const name = oneLine(own)
  return (
    <Sheet open onClose={onClose} title="Add exercise">
      <Loaded query={query} rows={5}>
        {({ items }) => (
          <View style={s.options}>
            {items.map((e) => <Pressable key={e.key} accessibilityRole="button" onPress={() => onPick(e.key, e.name)} style={({ pressed }) => [s.option, pressed && { opacity: 0.7 }]}><Text v="label">{e.name}</Text></Pressable>)}
          </View>
        )}
      </Loaded>
      <Field label="Another exercise" value={own} onChangeText={setOwn} maxLength={60} placeholder="Cable fly" hint="Counts towards your volume, without a record or leaderboard." />
      <Button label="Add" disabled={!name} onPress={() => onPick(null, name)} />
    </Sheet>
  )
}

function Saved({ result: { workout, newRecords } }: { result: WorkoutSaved }) {
  const first = newRecords[0]
  return (
    <View style={{ flex: 1 }}>
      <Screen footer={<>
        {first && <Button label="Share record" icon={Share2} variant="lemon" onPress={() => router.replace({ pathname: '/share', params: { exercise: first.exercise } })} />}
        <Button label="Done" onPress={goBack} />
      </>}>
        <Card tone={first ? 'lemon' : 'mint'} style={{ borderRadius: 36, padding: 26, gap: 4 }}>
          <Text v="label" accessibilityLiveRegion="assertive">Workout saved</Text>
          <Text v="display">{first ? plural(newRecords.length, 'new record') : 'Good work'}</Text>
        </Card>
        <Split>
          <Stat tone="sky" value={kg(workout.totalVolumeKg)} label="Volume" />
          <Stat value={String(workout.setsCount)} label="Sets" />
        </Split>
        {newRecords.length > 0 && (
          <Section title="New records">
            {newRecords.map((r) => <Row key={r.liftId} left={<RowIcon icon={Trophy} tone="lemon" />} title={`${r.name}: ${setText(r)}`} sub={r.previous ? `Before: ${setText(r.previous)}` : 'Your first record'} onPress={() => router.replace({ pathname: '/records/[exercise]', params: { exercise: r.exercise } })} />)}
          </Section>
        )}
      </Screen>
      {first && <Confetti />}
    </View>
  )
}

const s = StyleSheet.create({
  set: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: { flex: 1, minWidth: 0, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, paddingHorizontal: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 8, fontFamily: font.bold, fontSize: 17, color: color.ink, outlineStyle: 'none' as never },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 44, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: 16 },
})
