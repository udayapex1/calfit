import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, ClipboardList, Copy, Dumbbell, Plus, Salad, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DietTemplate, PlanKind, TemplateSummary, WorkoutTemplate } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { ago, go, plural } from '../lib'
import { Button, Card, Confirm, Empty, ErrorBox, Head, IconButton, Input, Loaded, LoadMore, Skeleton, Tabs, TextArea } from '../ui'

const seg = (kind: PlanKind) => (kind === 'WORKOUT' ? 'workout' : 'diet')
const path = (gymId: string, kind: PlanKind, id = '') => gymPath(gymId, `/${seg(kind)}-templates${id && `/${id}`}`)
const key = (gymId: string, kind: PlanKind) => [...gymKey(gymId), 'templates', kind]

export default function Templates({ kind, templateId }: { kind: PlanKind; templateId?: string }) {
  if (templateId) return <Editor key={`${kind}${templateId}`} kind={kind} id={templateId === 'new' ? undefined : templateId} />
  return <List kind={kind} />
}

function List({ kind }: { kind: PlanKind }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const list = usePages<TemplateSummary>([...key(gymId, kind), 'list'], path(gymId, kind))
  const Icon = kind === 'WORKOUT' ? Dumbbell : Salad
  return (
    <>
      <Head title="Plans" sub="Workout and diet templates. Send one to a member from their page.">
        <Button icon={Plus} disabled={!writable} onClick={() => go(`/templates/${seg(kind)}/new`)}>New {kind === 'WORKOUT' ? 'workout' : 'diet'}</Button>
      </Head>
      <div className="mb-4"><Tabs label="Kind" items={[['WORKOUT', 'Workouts'], ['DIET', 'Diets']] as const} value={kind} onChange={(k) => go(`/templates/${seg(k)}`)} /></div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={3} height={90} /> : list.items.length === 0
        ? <Empty icon={ClipboardList} title={`No ${kind === 'WORKOUT' ? 'workouts' : 'diets'} yet`} text="Make one once and send it to many members." action={<Button disabled={!writable} onClick={() => go(`/templates/${seg(kind)}/new`)}>Make one</Button>} />
        : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.items.map((t) => (
            <a key={t.templateId} href={`#/templates/${seg(kind)}/${t.templateId}`}>
              <Card tone={kind === 'WORKOUT' ? 'sky' : 'mint'} className="flex h-full flex-col gap-2 transition hover:ring-2 hover:ring-ink">
                <div className="flex items-start gap-2"><Icon size={20} /><h3 className="flex-1 font-extrabold">{t.title}</h3></div>
                {t.description && <p className="line-clamp-2 text-sm">{t.description}</p>}
                <p className="mt-auto text-sm text-ink/70">{plural(t.itemCount, kind === 'WORKOUT' ? 'exercise' : 'meal')} · changed {ago(t.updatedAt).toLowerCase()}</p>
              </Card>
            </a>
          ))}</div>}
      <LoadMore list={list} />
    </>
  )
}

type ExerciseRow = { dayLabel: string; exerciseName: string; sets: string; reps: string; restSeconds: string; notes: string }
type MealRow = { dayLabel: string; mealName: string; timeOfDay: string; description: string; calories: string; proteinG: string; carbsG: string; fatG: string }
const newExercise = (dayLabel = 'Day 1'): ExerciseRow => ({ dayLabel, exerciseName: '', sets: '3', reps: '10', restSeconds: '60', notes: '' })
const newMeal = (): MealRow => ({ dayLabel: '', mealName: '', timeOfDay: '', description: '', calories: '', proteinG: '', carbsG: '', fatG: '' })
const num = (s: string) => (s.trim() === '' ? undefined : Number(s))
const str = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))

function Editor({ kind, id }: { kind: PlanKind; id?: string }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const back = `/templates/${seg(kind)}`
  const q = useQuery({ queryKey: [...key(gymId, kind), id], queryFn: ({ signal }) => request<WorkoutTemplate | DietTemplate>(path(gymId, kind, id), { signal }), enabled: !!id })
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [target, setTarget] = useState('')
  const [exercises, setExercises] = useState<ExerciseRow[]>([newExercise()])
  const [meals, setMeals] = useState<MealRow[]>([newMeal()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleting, setDeleting] = useState(false)
  useEffect(() => {
    const t = q.data
    if (!t) return
    setTitle(t.title); setDescription(t.description ?? '')
    if ('exercises' in t) setExercises(t.exercises.map((e) => ({ dayLabel: e.dayLabel, exerciseName: e.exerciseName, sets: String(e.sets), reps: e.reps, restSeconds: str(e.restSeconds), notes: e.notes ?? '' })))
    if ('meals' in t) { setTarget(str(t.targetCalories)); setMeals(t.meals.map((m) => ({ dayLabel: m.dayLabel ?? '', mealName: m.mealName, timeOfDay: m.timeOfDay ?? '', description: m.description, calories: str(m.calories), proteinG: str(m.proteinG), carbsG: str(m.carbsG), fatG: str(m.fatG) }))) }
  }, [q.data])
  const save = useWrite<Record<string, unknown>, WorkoutTemplate | DietTemplate>({
    run: (body) => request(path(gymId, kind, id), { method: id ? 'PUT' : 'POST', body }),
    refresh: [key(gymId, kind)], done: 'Saved', onDone: (t) => { if (!id) go(`/templates/${seg(kind)}/${t.templateId}`) },
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const remove = useWrite<void, void>({ run: () => request(path(gymId, kind, id), { method: 'DELETE' }), refresh: [key(gymId, kind)], done: 'Deleted', onDone: () => go(back) })

  const submit = () => {
    const body = kind === 'WORKOUT'
      ? { title: title.trim(), description: description.trim() || undefined, exercises: exercises.map((e) => ({ dayLabel: e.dayLabel.trim() || 'Day 1', exerciseName: e.exerciseName.trim(), sets: Number(e.sets), reps: e.reps.trim(), restSeconds: num(e.restSeconds), notes: e.notes.trim() || undefined })) }
      : { title: title.trim(), description: description.trim() || undefined, targetCalories: num(target), meals: meals.map((m) => ({ dayLabel: m.dayLabel.trim() || undefined, mealName: m.mealName.trim(), timeOfDay: m.timeOfDay.trim() || undefined, description: m.description.trim(), calories: num(m.calories), proteinG: num(m.proteinG), carbsG: num(m.carbsG), fatG: num(m.fatG) })) }
    setErrors({})
    save.mutate(body)
  }
  // Row errors arrive as exercises.2.reps and the like.
  const rowError = (list: string, i: number) => Object.entries(errors).filter(([k]) => k.startsWith(`${list}.${i}.`)).map(([, v]) => v).join(' ')

  function move<T>(rows: T[], set: (r: T[]) => void, i: number, by: number) {
    const j = i + by
    if (j < 0 || j >= rows.length) return
    const next = [...rows]; [next[i], next[j]] = [next[j] as T, next[i] as T]; set(next)
  }

  if (id && !q.data) return <Loaded query={q}>{() => null}</Loaded>
  return (
    <>
      <a href={`#${back}`} className="mb-4 inline-flex items-center gap-2 font-bold text-mute hover:text-ink"><ArrowLeft size={17} />{kind === 'WORKOUT' ? 'Workouts' : 'Diets'}</a>
      <Head title={id ? title || 'Template' : `New ${kind === 'WORKOUT' ? 'workout' : 'diet'}`}>
        {id && writable && <Button variant="ghost" icon={Trash2} className="!text-danger" onClick={() => setDeleting(true)}>Delete</Button>}
        <Button busy={save.isPending} disabled={!writable} onClick={submit}>Save</Button>
      </Head>
      <Card className="mb-4 space-y-4">
        <Input label="Title" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder={kind === 'WORKOUT' ? 'Beginner full body' : 'Lean muscle 2,200 kcal'} />
        <TextArea label="Description" rows={2} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
        {kind === 'DIET' && <Input label="Calories a day" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} error={errors.targetCalories} className="max-w-xs" />}
      </Card>
      {errors.exercises && <p className="mb-2 font-bold text-danger">{errors.exercises}</p>}
      {errors.meals && <p className="mb-2 font-bold text-danger">{errors.meals}</p>}
      {kind === 'WORKOUT' ? (
        <div className="space-y-2">
          {exercises.map((e, i) => {
            const set = (patch: Partial<ExerciseRow>) => setExercises(exercises.map((x, j) => (j === i ? { ...x, ...patch } : x)))
            return (
              <Card key={i} className="!p-4">
                <div className="grid gap-3 sm:grid-cols-[110px_1fr_80px_100px_100px]">
                  <Input label="Day" value={e.dayLabel} maxLength={30} onChange={(ev) => set({ dayLabel: ev.target.value })} />
                  <Input label="Exercise" required value={e.exerciseName} maxLength={80} onChange={(ev) => set({ exerciseName: ev.target.value })} placeholder="Bench press" />
                  <Input label="Sets" inputMode="numeric" value={e.sets} onChange={(ev) => set({ sets: ev.target.value })} />
                  <Input label="Reps" value={e.reps} onChange={(ev) => set({ reps: ev.target.value })} placeholder="8-12" />
                  <Input label="Rest (s)" inputMode="numeric" value={e.restSeconds} onChange={(ev) => set({ restSeconds: ev.target.value })} />
                </div>
                <div className="mt-3 flex items-end gap-2">
                  <div className="flex-1"><Input label="Notes" value={e.notes} maxLength={300} onChange={(ev) => set({ notes: ev.target.value })} /></div>
                  <IconButton icon={ArrowUp} label="Move up" onClick={() => move(exercises, setExercises, i, -1)} />
                  <IconButton icon={ArrowDown} label="Move down" onClick={() => move(exercises, setExercises, i, 1)} />
                  <IconButton icon={Copy} label="Copy" onClick={() => setExercises([...exercises.slice(0, i + 1), { ...e }, ...exercises.slice(i + 1)])} />
                  <IconButton icon={Trash2} label="Remove" disabled={exercises.length === 1} onClick={() => setExercises(exercises.filter((_, j) => j !== i))} />
                </div>
                {rowError('exercises', i) && <p className="mt-2 text-sm font-bold text-danger">{rowError('exercises', i)}</p>}
              </Card>
            )
          })}
          <Button variant="light" icon={Plus} disabled={exercises.length >= 100} onClick={() => setExercises([...exercises, newExercise(exercises.at(-1)?.dayLabel)])}>Add exercise</Button>
        </div>
      ) : (
        <div className="space-y-2">
          {meals.map((m, i) => {
            const set = (patch: Partial<MealRow>) => setMeals(meals.map((x, j) => (j === i ? { ...x, ...patch } : x)))
            return (
              <Card key={i} className="!p-4">
                <div className="grid gap-3 sm:grid-cols-[110px_1fr_120px]">
                  <Input label="Day" value={m.dayLabel} maxLength={30} onChange={(ev) => set({ dayLabel: ev.target.value })} placeholder="Every day" />
                  <Input label="Meal" required value={m.mealName} maxLength={40} onChange={(ev) => set({ mealName: ev.target.value })} placeholder="Breakfast" />
                  <Input label="Time" value={m.timeOfDay} maxLength={20} onChange={(ev) => set({ timeOfDay: ev.target.value })} placeholder="8:00 AM" />
                </div>
                <div className="mt-3"><TextArea label="What to eat" required rows={2} maxLength={500} value={m.description} onChange={(ev) => set({ description: ev.target.value })} placeholder="4 egg whites, 2 rotis, 1 bowl dal" /></div>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                    <Input label="kcal" inputMode="numeric" value={m.calories} onChange={(ev) => set({ calories: ev.target.value })} />
                    <Input label="Protein g" inputMode="decimal" value={m.proteinG} onChange={(ev) => set({ proteinG: ev.target.value })} />
                    <Input label="Carbs g" inputMode="decimal" value={m.carbsG} onChange={(ev) => set({ carbsG: ev.target.value })} />
                    <Input label="Fat g" inputMode="decimal" value={m.fatG} onChange={(ev) => set({ fatG: ev.target.value })} />
                  </div>
                  <IconButton icon={ArrowUp} label="Move up" onClick={() => move(meals, setMeals, i, -1)} />
                  <IconButton icon={ArrowDown} label="Move down" onClick={() => move(meals, setMeals, i, 1)} />
                  <IconButton icon={Trash2} label="Remove" disabled={meals.length === 1} onClick={() => setMeals(meals.filter((_, j) => j !== i))} />
                </div>
                {rowError('meals', i) && <p className="mt-2 text-sm font-bold text-danger">{rowError('meals', i)}</p>}
              </Card>
            )
          })}
          <Button variant="light" icon={Plus} disabled={meals.length >= 50} onClick={() => setMeals([...meals, newMeal()])}>Add meal</Button>
        </div>
      )}
      <div className="mt-6 flex justify-end"><Button busy={save.isPending} disabled={!writable} onClick={submit}>Save</Button></div>
      <Confirm open={deleting} onClose={() => setDeleting(false)} title="Delete this template?" danger action="Delete" busy={remove.isPending} onConfirm={() => remove.mutate()}
        text="Members who were sent it keep their copy." />
    </>
  )
}
