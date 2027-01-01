import { useQuery } from '@tanstack/react-query'
import { CalendarOff, Copy, ImagePlus, QrCode, Star, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Gym, GymPhoto, Holiday, Timings } from '@shared/types.ts'
import { fieldErrors, gymPath, request, useWrite } from '../api'
import { gymKey, useGym, useGymId, useWritable } from '../gym'
import { checkDetails, checkPlace, checkTimings, detailsBody, detailsOf, DetailsFields, placeBody, placeOf, PlaceFields, TimingsEditor, type Details, type Place } from '../gymForm'
import { addDays, formatDay, fullDate, todayIST } from '../lib'
import { uploadPhoto } from '../photo'
import { toast } from '../toast'
import { Button, Card, Confirm, Empty, H2, Head, IconButton, Input, Loaded, Tag } from '../ui'

const MAX_PHOTOS = 8

export default function GymSettings() {
  const gym = useGym()
  return (
    <>
      <Head title="Gym settings" sub="What members see, where they can check in, and your plan." />
      <Loaded query={gym} rows={4}>{(g) => (
        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <DetailsCard g={g} />
            <PhotosCard g={g} />
            <PlaceCard g={g} />
            <HoursCard g={g} />
          </div>
          <div className="space-y-4">
            <CodeCard g={g} />
            <PlanCard g={g} />
            <HolidaysCard />
          </div>
        </div>
      )}</Loaded>
    </>
  )
}

/** One PATCH for one card. */
function useSaveGym(onFail?: (e: Record<string, string>) => void) {
  const gymId = useGymId()
  return useWrite<Record<string, unknown>, Gym>({
    run: (body) => request(gymPath(gymId), { method: 'PATCH', body }),
    refresh: [gymKey(gymId), ['me']], done: 'Saved',
    onFail: (e) => { const f = fieldErrors(e); if (onFail && Object.keys(f).length) { onFail(f); return true } },
  })
}
const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b)

function DetailsCard({ g }: { g: Gym }) {
  const { writable } = useWritable()
  const [v, setV] = useState<Details>(detailsOf(g))
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => setV(detailsOf(g)), [g])
  const save = useSaveGym(setErrors)
  return (
    <Card>
      <H2>Details</H2>
      <form onSubmit={(e) => { e.preventDefault(); const err = checkDetails(v); setErrors(err); if (!Object.keys(err).length) save.mutate(detailsBody(v)) }}>
        <fieldset disabled={!writable}><DetailsFields v={v} set={setV} errors={errors} /></fieldset>
        <Actions dirty={!same(v, detailsOf(g))} busy={save.isPending} undo={() => { setV(detailsOf(g)); setErrors({}) }} />
      </form>
    </Card>
  )
}

function PlaceCard({ g }: { g: Gym }) {
  const { writable } = useWritable()
  const [v, setV] = useState<Place>(placeOf(g))
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => setV(placeOf(g)), [g])
  const save = useSaveGym(setErrors)
  return (
    <Card>
      <H2>Location and check-in distance</H2>
      <form onSubmit={(e) => { e.preventDefault(); const err = checkPlace(v); setErrors(err); if (!Object.keys(err).length) save.mutate(placeBody(v)) }}>
        <fieldset disabled={!writable}><PlaceFields v={v} set={setV} errors={errors} /></fieldset>
        <Actions dirty={!same(v, placeOf(g))} busy={save.isPending} undo={() => { setV(placeOf(g)); setErrors({}) }} />
      </form>
    </Card>
  )
}

function HoursCard({ g }: { g: Gym }) {
  const { writable } = useWritable()
  const start = g.timings ?? {}
  const [v, setV] = useState<Timings>(start)
  const [error, setError] = useState<string>()
  useEffect(() => setV(g.timings ?? {}), [g])
  const save = useSaveGym((f) => setError(Object.values(f).join(' ')))
  return (
    <Card>
      <H2>Opening hours</H2>
      <form onSubmit={(e) => { e.preventDefault(); const err = checkTimings(v); setError(err); if (!err) save.mutate({ timings: v }) }}>
        <fieldset disabled={!writable}><TimingsEditor v={v} set={setV} error={error} /></fieldset>
        <Actions dirty={!same(v, start)} busy={save.isPending} undo={() => { setV(start); setError(undefined) }} />
      </form>
    </Card>
  )
}

function Actions({ dirty, busy, undo }: { dirty: boolean; busy: boolean; undo: () => void }) {
  const { writable } = useWritable()
  return (
    <div className="mt-4 flex justify-end gap-2">
      {dirty && <Button variant="light" onClick={undo}>Undo</Button>}
      <Button type="submit" busy={busy} disabled={!dirty || !writable}>Save</Button>
    </div>
  )
}

function PhotosCard({ g }: { g: Gym }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(0)
  const [removing, setRemoving] = useState<GymPhoto | null>(null)
  const refresh = [[...gymKey(gymId), 'details']]
  const add = useWrite<File, { items: GymPhoto[] }>({
    run: async (file) => request(gymPath(gymId, '/photos'), { method: 'POST', body: { ...(await uploadPhoto(file, 'GYM')) } }),
    refresh,
  })
  const remove = useWrite<string, { items: GymPhoto[] }>({ run: (id) => request(gymPath(gymId, `/photos/${encodeURIComponent(id)}`), { method: 'DELETE' }), refresh, done: 'Photo removed', onDone: () => setRemoving(null) })
  const room = MAX_PHOTOS - g.photos.length
  async function pick(files: FileList | null) {
    const list = [...(files ?? [])].filter((f) => f.type.startsWith('image/')).slice(0, room)
    if (input.current) input.current.value = ''
    if (!list.length) return
    setUploading(list.length)
    let done = 0
    // One at a time, in the order chosen, so the first stays the cover.
    for (const f of list) {
      try { await add.mutateAsync(f); done += 1 } catch { /* the toast said why */ }
      setUploading((n) => n - 1)
    }
    if (done) toast(done === 1 ? 'Photo added' : `${done} photos added`)
  }
  return (
    <Card>
      <H2 action={<Tag>{g.photos.length} of {MAX_PHOTOS}</Tag>}>Photos</H2>
      <p className="mb-3 text-sm text-mute">Shown to people who look up your gym. The first photo is the cover.</p>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pick(e.target.files)} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {g.photos.map((p, i) => (
          <figure key={p.photoId} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-app">
            <img src={p.url} alt={`Gym photo ${i + 1}`} className="size-full object-cover" loading="lazy" />
            {i === 0 && <Tag tone="lemon" className="absolute left-2 top-2"><Star size={12} />Cover</Tag>}
            {writable && <IconButton icon={Trash2} label="Remove photo" className="absolute right-2 top-2" onClick={() => setRemoving(p)} />}
          </figure>
        ))}
        {Array.from({ length: uploading }, (_, i) => <div key={`u${i}`} className="aspect-[4/3] animate-pulse rounded-2xl bg-ink/8" />)}
        {room - uploading > 0 && writable && (
          <button type="button" onClick={() => input.current?.click()} className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line font-bold text-mute hover:border-ink hover:text-ink">
            <ImagePlus size={22} />Add photos
          </button>
        )}
      </div>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title="Remove this photo?" danger action="Remove" busy={remove.isPending} text="It goes from your gym page." onConfirm={() => removing && remove.mutate(removing.photoId)} />
    </Card>
  )
}

function CodeCard({ g }: { g: Gym }) {
  const copy = (text: string, what: string) => void navigator.clipboard.writeText(text).then(() => toast(`${what} copied`), () => toast('Could not copy', 'error'))
  return (
    <Card tone="ink">
      <p className="text-sm text-white/70">Gym code</p>
      <p className="tabular my-1 text-4xl font-extrabold tracking-[0.2em]">{g.code ?? '—'}</p>
      <p className="mb-4 text-sm text-white/70">People type this in the CALFIT app to ask to join. You let them in on Join requests.</p>
      <div className="flex flex-wrap gap-2">
        {g.code && <Button variant="lemon" sm icon={Copy} onClick={() => copy(g.code ?? '', 'Code')}>Copy code</Button>}
        <Button variant="light" sm icon={QrCode} onClick={() => window.open('#/qr', '_blank', 'noopener')}>Check-in screen</Button>
      </div>
    </Card>
  )
}

const PLAN: Record<string, [string, 'mint' | 'sky' | 'lemon' | 'danger']> = { TRIAL: ['Free trial', 'sky'], ACTIVE: ['Active', 'mint'], GRACE: ['Payment due', 'lemon'], READ_ONLY: ['Read-only', 'danger'] }

function PlanCard({ g }: { g: Gym }) {
  const s = g.subscription
  if (!s) return null
  const [label, tone] = PLAN[s.status] ?? [s.status, 'sky']
  return (
    <Card tone={tone}>
      <H2 action={<Tag tone="white">{label}</Tag>}>Your CALFIT plan</H2>
      <dl className="space-y-2 text-sm">
        {s.status === 'TRIAL' && <Row k="Trial ends" v={`${fullDate(s.trialEndsAt)}${s.trialDaysLeft !== null ? ` (${s.trialDaysLeft} days left)` : ''}`} />}
        {s.currentPeriodEnd && <Row k="Paid until" v={fullDate(s.currentPeriodEnd)} />}
        {s.graceEndsAt && <Row k="Pay by" v={fullDate(s.graceEndsAt)} />}
        <Row k="Price" v={`₹${s.pricePerMonth.toLocaleString('en-IN')} a month`} />
        <Row k="WhatsApp messages" v={`${s.monthlyMessageLimit.toLocaleString('en-IN')} a month`} />
      </dl>
      {s.status === 'READ_ONLY' && <p className="mt-3 text-sm font-bold">Changes are off until the plan is paid. Members can still check in.</p>}
      <Button sm variant="light" className="mt-4" onClick={() => { window.location.hash = '/billing' }}>{s.status === 'TRIAL' ? 'See plans' : 'Pay or renew'}</Button>
    </Card>
  )
}
const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-3"><dt>{k}</dt><dd className="text-right font-bold">{v}</dd></div>

function HolidaysCard() {
  const gymId = useGymId()
  const { writable } = useWritable()
  const today = todayIST()
  const key = [...gymKey(gymId), 'holidays']
  const list = useQuery({ queryKey: [...key, today], queryFn: ({ signal }) => request<{ items: Holiday[] }>(gymPath(gymId, '/holidays'), { query: { from: today }, signal }), select: (d) => d.items })
  const [date, setDate] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const add = useWrite<{ date: string; reason?: string }, Holiday>({
    run: (body) => request(gymPath(gymId, '/holidays'), { method: 'POST', body }), refresh: [key], done: 'Holiday added',
    onDone: () => { setDate(''); setReason(''); setErrors({}) },
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const remove = useWrite<string, void>({ run: (id) => request(gymPath(gymId, `/holidays/${id}`), { method: 'DELETE' }), refresh: [key], done: 'Holiday removed' })
  return (
    <Card>
      <H2>Holidays</H2>
      <p className="mb-3 text-sm text-mute">Days the gym is closed. Members' streaks don't break on these days.</p>
      {writable && (
        <form className="mb-4 space-y-3" onSubmit={(e) => { e.preventDefault(); if (!date) return setErrors({ date: 'Choose a day.' }); add.mutate({ date, reason: reason.trim() || undefined }) }}>
          <Input label="Day" type="date" value={date} min={today} max={addDays(today, 365)} onChange={(e) => setDate(e.target.value)} error={errors.date} />
          <Input label="Reason" value={reason} maxLength={100} onChange={(e) => setReason(e.target.value)} error={errors.reason} placeholder="Diwali" />
          <Button type="submit" sm busy={add.isPending}>Add holiday</Button>
        </form>
      )}
      <Loaded query={list} rows={2} height={44}>{(items) => items.length === 0
        ? <Empty icon={CalendarOff} tone="app" title="No holidays coming up" />
        : <ul className="space-y-2">{items.map((h) => (
            <li key={h.id} className="flex items-center gap-3 rounded-2xl bg-app px-4 py-2">
              <span className="flex-1"><b>{formatDay(h.date)}</b>{h.reason && <span className="text-mute"> · {h.reason}</span>}</span>
              {writable && <IconButton icon={Trash2} label="Remove holiday" onClick={() => remove.mutate(h.id)} />}
            </li>
          ))}</ul>}
      </Loaded>
    </Card>
  )
}
