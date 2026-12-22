import { motion } from 'framer-motion'
import { Check, Crown, Plus } from 'lucide-react'
import { useState } from 'react'
import { Avatar, Shape, type Kind } from '../components/art'
import { Bar, Button, Card, H2, Head, Modal, Tabs, Tag } from '../components/ui'
import { BADGES, ME } from '../data'
import { num, useUnits } from '../lib'
import { METRICS, ranking, type MetricKey } from '../score'
import { useActions, useStore } from '../store'

export function Leaderboard() {
  const { s } = useStore()
  const [period, setPeriod] = useState<'Weekly' | 'Monthly'>('Weekly')
  const [scope, setScope] = useState<'My gym' | 'Friends' | 'Everyone'>('My gym')
  const [metric, setMetric] = useState('Club Score')
  const [how, setHow] = useState(false)
  const key: MetricKey = METRICS.find((m) => m.label === metric)?.key ?? 'score'
  const rows = ranking(period === 'Weekly' ? 'week' : 'month', scope === 'My gym' ? 'gym' : scope === 'Friends' ? 'friends' : 'all', key, s)
  const podium = [rows[1], rows[0], rows[2]]
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Head title="Leaderboard" sub="Your next level starts here"><Button variant="light" sm onClick={() => setHow(true)}>How scores work</Button></Head>
      <div className="flex flex-wrap justify-between gap-3"><Tabs label="Period" items={['Weekly', 'Monthly'] as const} value={period} onChange={setPeriod} /><Tabs label="Group" items={['My gym', 'Friends', 'Everyone'] as const} value={scope} onChange={setScope} /></div>
      <Tabs label="Metric" items={['Club Score', ...METRICS.map((m) => m.label)]} value={metric} onChange={setMetric} />
      <Card tone="lav" className="grid grid-cols-3 items-end gap-2 !pb-0 !pt-6">
        {podium.map((r, i) => r && (
          <motion.a href={'#/profile/' + r.m.id} key={r.m.id + metric + period} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.08 }} className="flex flex-col items-center text-center">
            {i === 1 && <Crown fill="currentColor" />}
            <Avatar id={r.m.id} size={i === 1 ? 84 : 62} ring />
            <strong className="mt-1 text-sm leading-tight">{r.m.id === ME ? 'You' : r.m.name}</strong>
            <span className={`mt-2 flex w-full flex-col items-center justify-start rounded-t-3xl pt-3 ${['h-20 bg-white', 'h-28 bg-lemon', 'h-16 bg-white'][i]}`}><span className="text-2xl font-extrabold">{r.value}</span><span className="text-xs">#{[2, 1, 3][i]}</span></span>
          </motion.a>
        ))}
      </Card>
      <ol className="space-y-2">
        {rows.slice(3).map((r, i) => (
          <li key={r.m.id}><a href={'#/profile/' + r.m.id} className={`flex items-center gap-3 rounded-full border p-2 pr-5 ${r.m.id === ME ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>
            <span className="w-8 text-center text-lg font-extrabold">{i + 4}</span><Avatar id={r.m.id} size={40} /><span className="min-w-0 flex-1"><strong className="block truncate">{r.m.id === ME ? 'You' : r.m.name}</strong><span className="block truncate text-xs opacity-70">{r.m.gym}</span></span><strong className="text-xl">{r.value}</strong>
          </a></li>
        ))}
      </ol>
      {!s.settings.leaderboard && <p className="text-center text-mute">You are hidden from leaderboards. Change this in Settings.</p>}
      <Modal open={how} onClose={() => setHow(false)} title="How scores work">
        <p className="mb-3">Club Score is out of 100. Showing up is only one part of it.</p>
        <ul className="space-y-2">{METRICS.map((m) => <li key={m.key} className="rounded-2xl bg-white p-3"><div className="flex justify-between"><strong>{m.label}</strong><strong>{m.weight}%</strong></div><p className="text-sm text-mute">{m.note}</p></li>)}</ul>
      </Modal>
    </div>
  )
}

export function Challenges() {
  const { s, set, toast } = useStore()
  const act = useActions()
  const u = useUnits()
  const [kind, setKind] = useState<'All' | 'Weekly' | 'Club'>('All')
  const [party, setParty] = useState('')
  const art: [Kind, string][] = [['ring', 'orange'], ['dumbbell', 'slate'], ['block', 'violet'], ['ball', 'pink'], ['bell', 'slate']]
  const log = (id: string) => {
    const c = s.challenges.find((x) => x.id === id)!
    const step = c.unit === 'kg' ? 2500 : 1
    const done = Math.min(c.goal, c.done + step)
    set((x) => ({ challenges: x.challenges.map((y) => (y.id === id ? { ...y, done } : y)) }))
    if (done >= c.goal) setParty(c.title); else toast('Progress logged')
  }
  return (
    <div className="space-y-4">
      <Head title="Challenges" sub="Show up. Stack days."><Tabs label="Challenge type" items={['All', 'Weekly', 'Club'] as const} value={kind} onChange={setKind} /></Head>
      <div className="grid gap-4 md:grid-cols-2">
        {s.challenges.map((c, i) => ({ c, i })).filter(({ c }) => kind === 'All' || c.kind === kind).map(({ c, i }) => {
          const on = s.joined.includes(c.id)
          const full = c.done >= c.goal
          const amount = (n: number) => (c.unit === 'kg' ? u.w(n) : `${num(n)} ${c.unit}`)
          return (
            <Card key={c.id} tone={c.tone} className="relative overflow-hidden">
              <Shape kind={art[i % 5][0]} color={art[i % 5][1]} size={104} className="absolute -right-3 -top-3" rotate={16} />
              <Tag>{c.kind} · {c.ends}</Tag>
              <h2 className="mt-3 max-w-[70%] text-3xl font-bold leading-tight">{c.title}</h2>
              <p className="mt-1 max-w-[75%]">{c.desc}</p>
              <div className="mt-5"><Bar value={(c.done / c.goal) * 100} track="bg-white/60" /><p className="mt-2 flex justify-between text-sm font-bold"><span>{amount(c.done)} of {amount(c.goal)}</span><span>{c.people + (on ? 1 : 0)} joined</span></p></div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button sm variant={on ? 'light' : 'ink'} onClick={() => act.join(c.id, c.title)}>{on ? 'Leave' : 'Join challenge'}</Button>
                {on && !full && <Button sm onClick={() => log(c.id)}><Plus size={15} />Log progress</Button>}
                {full && <Button sm onClick={() => act.post({ caption: `Finished the ${c.title} challenge.`, badge: c.title })}><Check size={15} />Share the win</Button>}
              </div>
            </Card>
          )
        })}
      </div>
      <section><H2>Milestones</H2><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{BADGES.map((b) => <button key={b.id} type="button" onClick={() => setParty(b.title)} className="rounded-[28px] border border-line bg-white p-4 text-left"><Shape kind="ball" color={({ lemon: 'yellow', lav: 'violet', sun: 'orange', rose: 'pink' } as Record<string, string>)[b.tone]} size={52} /><strong className="mt-3 block">{b.title}</strong><span className="text-sm text-mute">{b.note}</span></button>)}</div></section>
      <Modal open={!!party} onClose={() => setParty('')} title="Milestone">
        <div className="rounded-3xl bg-lemon p-8 text-center">
          <motion.div initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', bounce: 0.5 }} className="flex justify-center"><Shape kind="ring" color="violet" size={140} /></motion.div>
          <p className="mt-4 text-3xl font-extrabold">{party}</p><p>Earned. Keep the chain going.</p>
          <Button className="mt-4" onClick={() => { act.post({ caption: `Celebrating: ${party}.`, badge: party }); setParty('') }}>Share to feed</Button>
        </div>
      </Modal>
    </div>
  )
}
