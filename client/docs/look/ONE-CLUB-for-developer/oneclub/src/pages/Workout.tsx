import { AnimatePresence, motion } from 'framer-motion'
import { Check, History, Plus, Timer, Trophy, X } from 'lucide-react'
import { useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Avatar, Shape } from '../components/art'
import { Button, Card, field, H2, Head, Modal, Tag, TONE } from '../components/ui'
import { byId, EXERCISES, PLANS } from '../data'
import { clock, go, num, useNow, useUnits } from '../lib'
import { useActions, useStore, type Active, type Log } from '../store'

const volumeOf = (a: Active) => a.moves.flatMap((m) => m.sets).filter((x) => x.done).reduce((t, x) => t + x.kg * x.reps, 0)

function Done({ log, records, close }: { log: Log; records: string[]; close: () => void }) {
  const act = useActions()
  const u = useUnits()
  const share = () => { act.post({ caption: `${log.title} done.`, workout: { title: log.title, mins: log.mins, volume: log.volume, sets: log.sets, prs: log.prs } }); go('/feed') }
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="relative mx-auto max-w-lg overflow-hidden rounded-[36px] bg-lav p-8 text-center">
      {Array.from({ length: 36 }, (_, i) => (
        <motion.span key={i} aria-hidden="true" className="absolute top-0 h-3 w-2 rounded-full" style={{ left: `${(i * 37) % 100}%`, background: ['#ffbd59', '#ffe24a', '#ffa8f5', '#a9caff', '#12121a'][i % 5] }}
          initial={{ y: -30, rotate: 0 }} animate={{ y: 700, rotate: 360 + i * 20 }} transition={{ duration: 2.2 + (i % 5) * 0.3, delay: (i % 9) * 0.08 }} />
      ))}
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.2 }} className="relative flex justify-center"><Shape kind="dumbbell" color="slate" size={170} rotate={-14} /></motion.div>
      <h1 className="relative text-4xl font-extrabold tracking-tight">Workout complete</h1>
      <p className="relative mt-1 font-semibold">{log.title} is in the books.</p>
      <dl className="relative mt-6 grid grid-cols-2 gap-3 text-left">
        {[['Time', `${log.mins} min`], ['Volume', u.w(log.volume)], ['Sets', num(log.sets)], ['Records', num(log.prs)]].map(([k, v]) => <div key={k} className="rounded-3xl bg-white p-4"><dt className="text-sm text-mute">{k}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>)}
      </dl>
      {records.length > 0 && <p className="relative mt-4 flex items-center justify-center gap-2 rounded-full bg-lemon p-3 font-extrabold"><Trophy size={18} />New record: {records.join(', ')}</p>}
      <div className="relative mt-6 flex flex-wrap justify-center gap-3"><Button onClick={share}>Share to feed</Button><Button variant="light" onClick={close}>Done</Button></div>
    </motion.div>
  )
}

export default function Workout() {
  const { s, set, toast } = useStore()
  const act = useActions()
  const u = useUnits()
  const now = useNow(500)
  const [picker, setPicker] = useState(false)
  const [q, setQ] = useState('')
  const [hist, setHist] = useState('')
  const [done, setDone] = useState<{ log: Log; records: string[] } | null>(null)
  const a = s.active
  const update = (fn: (a: Active) => Active) => set((c) => (c.active ? { active: fn(c.active) } : {}))
  const editSet = (mi: number, si: number, patch: Partial<Active['moves'][number]['sets'][number]>) =>
    update((x) => ({ ...x, moves: x.moves.map((m, i) => (i !== mi ? m : { ...m, sets: m.sets.map((r, j) => (j === si ? { ...r, ...patch } : r)) })) }))
  const toggle = (mi: number, si: number) => {
    const row = a!.moves[mi].sets[si]
    const name = a!.moves[mi].name
    editSet(mi, si, { done: !row.done })
    if (!row.done) {
      update((x) => ({ ...x, restEnds: Date.now() + 90000 }))
      if (row.kg > (s.prs[name] ?? 0)) toast(`Personal record on ${name}`)
    }
  }
  const finish = () => {
    if (!a) return
    const rows = a.moves.flatMap((m) => m.sets.filter((x) => x.done).map((x) => ({ ...x, name: m.name })))
    if (!rows.length) return toast('Complete at least one set first')
    const prs = { ...s.prs }
    const records = new Set<string>()
    rows.forEach((r) => { if (r.kg > (prs[r.name] ?? 0)) { prs[r.name] = r.kg; records.add(r.name) } })
    const volume = volumeOf(a)
    const log: Log = { id: 'h' + Date.now(), title: a.title, date: 'Sun 13 Dec', mins: Math.max(1, Math.round((Date.now() - a.startedAt) / 60000)), volume, sets: rows.length, prs: records.size }
    set((c) => ({
      active: null, prs, history: [log, ...c.history], trainedToday: true,
      week: c.week.map((v, i) => (i === 6 ? v + volume : v)),
      stats: { ...c.stats, streak: c.trainedToday ? c.stats.streak : c.stats.streak + 1, month: c.stats.month + 1, volume: c.stats.volume + volume, calories: c.stats.calories + rows.length * 18 },
    }))
    setDone({ log, records: [...records] })
  }

  if (done) return <Done {...done} close={() => setDone(null)} />

  if (!a) return (
    <div className="space-y-5">
      <Head title="Workouts" sub="Pick a plan or start empty"><Button onClick={() => act.start('Free session', [])}><Plus size={17} />Empty workout</Button></Head>
      <div className="grid gap-3 md:grid-cols-3">
        {PLANS.map((p) => (
          <Card key={p.id} tone={p.tone} className="flex flex-col gap-3">
            <Tag className="self-start">{p.level}</Tag>
            <h2 className="text-3xl font-bold">{p.title}</h2>
            <ul className="text-sm leading-relaxed">{p.moves.map(([n, sets, reps]) => <li key={n} className="flex justify-between gap-2"><span>{n}</span><span className="font-bold">{sets} × {reps}</span></li>)}</ul>
            <div className="mt-auto flex items-center gap-3 pt-4"><Avatar id={p.coach} size={38} ring /><span className="flex-1 text-sm leading-tight">{p.mins} min<br /><strong>{byId(p.coach).name}</strong></span><Button sm onClick={() => act.start(p.title, p.moves)}>Start</Button></div>
          </Card>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card><H2>History</H2><ul>{s.history.slice(0, 6).map((h) => <li key={h.id} className="flex justify-between gap-3 border-t border-line py-3 first:border-0"><span><strong className="block">{h.title}</strong><span className="text-sm text-mute">{h.date} · {h.mins} min · {h.sets} sets</span></span><span className="text-right font-extrabold">{u.w(h.volume)}{h.prs > 0 && <Tag className="ml-2 bg-lemon">PR</Tag>}</span></li>)}</ul></Card>
        <Card><H2>Personal records</H2><ul className="max-h-80 overflow-y-auto">{Object.entries(s.prs).map(([k, v]) => <li key={k} className="border-t border-line first:border-0"><button type="button" onClick={() => setHist(k)} className="flex w-full items-center justify-between py-3 text-left"><span>{k}</span><span className="flex items-center gap-2 font-extrabold">{u.w(v)}<History size={15} /></span></button></li>)}</ul></Card>
      </div>
      <HistoryModal name={hist} close={() => setHist('')} />
    </div>
  )

  const elapsed = (now - a.startedAt) / 1000
  const rest = (a.restEnds - now) / 1000
  const total = a.moves.flatMap((m) => m.sets)
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-24">
      <Card tone="ink" className="sticky top-3 z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-extrabold">{a.title}</h1><p className="text-white/70">{total.filter((x) => x.done).length} of {total.length} sets</p></div>
          <div className="flex gap-5"><p><span className="block text-xs text-white/70">Time</span><strong className="text-2xl tabular-nums">{clock(elapsed)}</strong></p><p><span className="block text-xs text-white/70">Volume</span><strong className="text-2xl">{u.w(volumeOf(a))}</strong></p></div>
          <Button variant="lemon" onClick={finish}>Finish</Button>
        </div>
      </Card>
      {a.moves.length === 0 && <Card><p className="text-mute">No exercises yet. Add your first one.</p></Card>}
      {a.moves.map((m, mi) => (
        <Card key={m.name} tone="white">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="flex-1 text-xl font-extrabold">{m.name}</h2>
            <button type="button" aria-label={`History for ${m.name}`} onClick={() => setHist(m.name)} className="grid size-11 place-items-center rounded-full bg-app"><History size={17} /></button>
            <button type="button" aria-label={`Remove ${m.name}`} onClick={() => update((x) => ({ ...x, moves: x.moves.filter((_, i) => i !== mi) }))} className="grid size-11 place-items-center rounded-full bg-app"><X size={17} /></button>
          </div>
          <div className="grid grid-cols-[36px_1fr_1fr_48px] gap-2 px-1 text-xs font-bold text-mute"><span>Set</span><span>Weight ({u.unit})</span><span>Reps</span><span>Done</span></div>
          {m.sets.map((r, si) => (
            <div key={si} className={`mt-2 grid grid-cols-[36px_1fr_1fr_48px] items-center gap-2 rounded-2xl p-1 transition ${r.done ? 'bg-mint' : ''}`}>
              <strong className="text-center">{si + 1}</strong>
              <input type="number" min="0" inputMode="decimal" aria-label={`Set ${si + 1} weight`} value={u.show(r.kg)} onChange={(e) => editSet(mi, si, { kg: u.toKg(Math.max(0, +e.target.value)) })} className={field} />
              <input type="number" min="0" inputMode="numeric" aria-label={`Set ${si + 1} reps`} value={r.reps} onChange={(e) => editSet(mi, si, { reps: Math.max(0, Math.round(+e.target.value)) })} className={field} />
              <button type="button" aria-label={`Mark set ${si + 1} done`} aria-pressed={r.done} onClick={() => toggle(mi, si)} className={`grid size-12 place-items-center rounded-2xl ${r.done ? 'bg-ink text-white' : 'border border-line bg-white'}`}><Check size={20} /></button>
            </div>
          ))}
          <Button sm variant="soft" className="mt-3 w-full" onClick={() => update((x) => ({ ...x, moves: x.moves.map((y, i) => (i !== mi ? y : { ...y, sets: [...y.sets, { ...(y.sets.at(-1) ?? { kg: 20, reps: 10 }), done: false }] })) }))}><Plus size={15} />Add set</Button>
        </Card>
      ))}
      <div className="flex flex-wrap gap-3"><Button variant="light" className="flex-1" onClick={() => setPicker(true)}><Plus size={17} />Add exercise</Button><Button variant="soft" onClick={() => { set(() => ({ active: null })); toast('Workout discarded') }}>Discard</Button></div>

      <AnimatePresence>
        {rest > 0 && (
          <motion.div role="timer" aria-label="Rest timer" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-sm items-center gap-3 rounded-full bg-sun p-2 pl-5 shadow-xl lg:bottom-6">
            <Timer /><span className="flex-1 text-xl font-extrabold tabular-nums">Rest {clock(Math.ceil(rest))}</span>
            <Button sm variant="light" onClick={() => update((x) => ({ ...x, restEnds: x.restEnds + 15000 }))}>+15s</Button><Button sm onClick={() => update((x) => ({ ...x, restEnds: 0 }))}>Skip</Button>
          </motion.div>
        )}
      </AnimatePresence>

      <Modal open={picker} onClose={() => setPicker(false)} title="Add exercise">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or muscle" aria-label="Search exercises" className={field} />
        <ul className="mt-3 space-y-1">
          {EXERCISES.filter((e) => !a.moves.some((m) => m.name === e.name) && (e.name + e.group).toLowerCase().includes(q.toLowerCase())).map((e) => (
            <li key={e.name}><button type="button" onClick={() => { update((x) => ({ ...x, moves: [...x.moves, { name: e.name, sets: [{ kg: Math.round((s.prs[e.name] ?? 20) * 0.8), reps: 10, done: false }] }] })); setPicker(false); setQ('') }} className="flex w-full justify-between rounded-2xl bg-white p-3 text-left"><strong>{e.name}</strong><span className="text-mute">{e.group}</span></button></li>
          ))}
        </ul>
      </Modal>
      <HistoryModal name={hist} close={() => setHist('')} />
    </div>
  )
}

function HistoryModal({ name, close }: { name: string; close: () => void }) {
  const { s } = useStore()
  const u = useUnits()
  const best = s.prs[name] ?? 20
  const data = [0.82, 0.85, 0.89, 0.9, 0.94, 0.96, 1].map((k, i) => ({ d: ['2 Nov', '9 Nov', '16 Nov', '23 Nov', '30 Nov', '7 Dec', 'Best'][i], v: u.show(best * k) }))
  return (
    <Modal open={!!name} onClose={close} title={name}>
      <p className="mb-3 rounded-2xl bg-lemon p-3 font-extrabold">Personal record: {u.w(best)}</p>
      <div className={`h-48 rounded-3xl p-2 ${TONE.white}`}><ResponsiveContainer><LineChart data={data} margin={{ left: 8, right: 16, top: 12 }}><XAxis dataKey="d" tickLine={false} axisLine={false} fontSize={11} /><YAxis hide domain={['dataMin - 3', 'dataMax + 3']} /><Tooltip formatter={(v) => [`${v} ${u.unit}`, 'Top set']} /><Line dataKey="v" stroke="#12121a" strokeWidth={3} /></LineChart></ResponsiveContainer></div>
    </Modal>
  )
}
