import { MapPin, MessageCircle, Plus, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Area, AreaChart, Bar as RBar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { Avatar, Shape } from '../components/art'
import { Bar, Button, Card, field, H2, Head, Modal, Tabs, Tag } from '../components/ui'
import { byId, GYMS, MEMBERS, PLANS, type Tone } from '../data'
import { go, num } from '../lib'
import { useActions, useStore } from '../store'

// Trainer of the Month: published formula, same inputs for every coach (percent, 0-100).
const FACTORS = [['Client sessions completed', 40], ['Client progress', 30], ['Sessions led', 20], ['Member feedback', 10]] as const
const COACHES: Record<string, { values: number[]; clients: number; tag: string }> = {
  maya: { values: [94, 88, 90, 96], clients: 18, tag: 'Strength' },
  sam: { values: [89, 92, 82, 90], clients: 14, tag: 'Powerlifting' },
  lina: { values: [91, 80, 95, 97], clients: 22, tag: 'Yoga and recovery' },
  arjun: { values: [84, 83, 92, 88], clients: 16, tag: 'Conditioning' },
}
const score = (v: number[]) => Math.round(FACTORS.reduce((a, [, w], i) => a + (v[i] * w) / 100, 0) * 10) / 10
const RANKED = Object.keys(COACHES).sort((a, b) => score(COACHES[b].values) - score(COACHES[a].values))
const CLIENTS = [
  { id: 'alex', adherence: 87, gain: '+6% bench', last: 'Fri, Leg Day' },
  { id: 'priya', adherence: 96, gain: '+11% squat', last: 'Today, Leg Day' },
  { id: 'marcus', adherence: 74, gain: '+4% deadlift', last: 'Thu, Pull Day' },
  { id: 'diego', adherence: 66, gain: '+9% row', last: 'Mon, Pull Day' },
]

export function Trainers() {
  const { s, set, toast } = useStore()
  const [view, setView] = useState<'Coaches' | 'Trainer dashboard'>('Coaches')
  const best = RANKED[0]
  return (
    <div className="space-y-4">
      <Head title="Trainers" sub="Coaching at your club"><Tabs label="View" items={['Coaches', 'Trainer dashboard'] as const} value={view} onChange={setView} /></Head>
      {view === 'Coaches' ? (
        <>
          <Card tone="lav" className="relative grid gap-6 overflow-hidden !p-6 md:grid-cols-2">
            <div>
              <Tag><Trophy size={13} />Trainer of the Month · December</Tag>
              <div className="mt-4 flex items-center gap-4"><Avatar id={best} size={88} ring /><div><h2 className="text-3xl font-extrabold leading-tight">{byId(best).name}</h2><p>{COACHES[best].tag} · score {score(COACHES[best].values)}</p></div></div>
              <p className="mt-3 text-sm">The same four measures apply to every coach. No manual votes.</p>
            </div>
            <div className="space-y-3">{FACTORS.map(([label, w], i) => <div key={label}><p className="mb-1 flex justify-between text-sm font-bold"><span>{label} ({w}%)</span><span>{COACHES[best].values[i]}</span></p><Bar value={COACHES[best].values[i]} track="bg-white/60" /></div>)}</div>
          </Card>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {RANKED.map((id, i) => (
              <Card key={id} tone={(['sun', 'sky', 'rose', 'mint'] as Tone[])[i]} className="flex flex-col items-start gap-2">
                <Avatar id={id} size={64} ring />
                <h3 className="text-xl font-extrabold">{byId(id).name}</h3>
                <p className="text-sm">{COACHES[id].tag} · {COACHES[id].clients} members<br />{byId(id).gym}</p>
                <Tag>Score {score(COACHES[id].values)}</Tag>
                <div className="mt-2 flex gap-2"><Button sm onClick={() => go('/messages/' + id)}><MessageCircle size={15} />Message</Button><Button sm variant="light" onClick={() => go('/profile/' + id)}>Profile</Button></div>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <>
          <Card tone="ink" className="flex items-center gap-4"><Avatar id="maya" size={56} /><div><p className="text-sm text-white/70">Demo view as coach</p><h2 className="text-2xl font-extrabold">Maya Torres</h2></div></Card>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {([['lemon', '18', 'Assigned members'], ['white', '81%', 'Avg. plan adherence'], ['white', '42', 'Sessions this month'], ['mint', '+7%', 'Avg. strength gain']] as const).map(([t, v, k]) => <Card key={k} tone={t} className="!p-4"><p className="text-2xl font-extrabold">{v}</p><p className="text-sm text-mute">{k}</p></Card>)}
          </div>
          <Card>
            <H2>Assigned members</H2>
            <ul>{CLIENTS.map((c) => (
              <li key={c.id} className="grid items-center gap-3 border-t border-line py-4 first:border-0 md:grid-cols-[1.4fr_1fr_1fr_auto]">
                <a href={'#/profile/' + c.id} className="flex items-center gap-3"><Avatar id={c.id} /><span><strong className="block">{byId(c.id).name}</strong><span className="text-sm text-mute">Last: {c.id === 'alex' && s.trainedToday ? `Today, ${s.history[0].title}` : c.last}</span></span></a>
                <div><p className="mb-1 flex justify-between text-sm"><span>Adherence</span><strong>{c.adherence}%</strong></p><Bar value={c.adherence} className={c.adherence > 80 ? 'bg-ink' : 'bg-sun'} /></div>
                <Tag className="justify-self-start bg-mint">{c.gain}</Tag>
                <label className="flex items-center gap-2 text-sm font-bold">Plan
                  <select value={s.plans[c.id]} onChange={(e) => { const v = e.target.value; set((x) => ({ plans: { ...x.plans, [c.id]: v } })); toast(`${v} assigned to ${byId(c.id).name}`) }} className={field + ' min-h-10'}>{PLANS.map((p) => <option key={p.id}>{p.title}</option>)}</select>
                </label>
              </li>
            ))}</ul>
          </Card>
          <Card tone="sky">
            <H2>Activity</H2>
            <ul className="space-y-2">{[['priya', 'logged Leg Day with a squat record', '1 h ago'], ['marcus', 'missed Wednesday conditioning', '3 h ago'], ['diego', 'sent a form check video', 'Yesterday']].map(([id, what, ago]) => (
              <li key={id} className="flex items-center gap-3 rounded-full bg-white/70 p-2 pr-4"><Avatar id={id} size={36} /><span className="flex-1"><strong>{byId(id).name}</strong> {what}<span className="block text-xs">{ago}</span></span><Button sm variant="light" aria-label={`Message ${byId(id).name}`} onClick={() => go('/messages/' + id)}><MessageCircle size={15} /></Button></li>
            ))}</ul>
          </Card>
        </>
      )}
    </div>
  )
}

const HOURS = [['6a', 22], ['8a', 34], ['10a', 18], ['12p', 27], ['2p', 14], ['4p', 31], ['6p', 58], ['8p', 39], ['10p', 9]].map(([h, v]) => ({ h, v }))
const ENGAGE = [['Jul', 41], ['Aug', 46], ['Sep', 52], ['Oct', 58], ['Nov', 63], ['Dec', 68]].map(([m, v]) => ({ m, v }))

export function Gym() {
  const { s, set, toast } = useStore()
  const act = useActions()
  const [arrivals, setArrivals] = useState([['priya', '17:52'], ['maya', '17:40'], ['diego', '17:31'], ['marcus', '17:05']])
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState(500)
  const simulate = () => {
    const next = MEMBERS.find((m) => !arrivals.some(([id]) => id === m.id) && m.id !== 'alex')
    if (!next) return toast('Everyone in the demo is already in')
    setArrivals([[next.id, '18:0' + (arrivals.length % 10)], ...arrivals])
    toast(`${next.name} checked in`)
  }
  const create = () => {
    set((c) => ({ challenges: [...c.challenges, { id: 'u' + Date.now(), title: name.trim(), kind: 'Club', desc: 'Set by your gym.', goal, done: 0, unit: 'workouts', people: 0, ends: '30 days left', tone: 'mint' }] }))
    toast('Challenge published'); setCreating(false); setName('')
  }
  return (
    <div className="space-y-4">
      <Head title="Gym dashboard" sub={GYMS[0] + ' · owner view'}><Button onClick={() => setCreating(true)}><Plus size={17} />New challenge</Button></Head>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([['lav', '486', 'Members'], ['sun', num(140 + arrivals.length + (s.checkedIn ? 1 : 0)), 'Check-ins today'], ['sky', '68%', 'Weekly engagement'], ['rose', num(s.challenges.filter((c) => c.kind === 'Club').length), 'Live club challenges']] as const).map(([t, v, k]) => <Card key={k} tone={t}><p className="text-3xl font-extrabold">{v}</p><p className="text-sm">{k}</p></Card>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><H2>Check-ins by hour</H2><div className="h-52" role="img" aria-label="Check-ins peak at 6 pm"><ResponsiveContainer><BarChart data={HOURS}><XAxis dataKey="h" tickLine={false} axisLine={false} /><Tooltip /><RBar dataKey="v" name="Check-ins" fill="#b7a0fb" radius={10} /></BarChart></ResponsiveContainer></div></Card>
        <Card><H2>Member engagement</H2><div className="h-52" role="img" aria-label="Engagement rose from 41 to 68 percent"><ResponsiveContainer><AreaChart data={ENGAGE} margin={{ left: 12, right: 12 }}><XAxis dataKey="m" tickLine={false} axisLine={false} /><Tooltip /><Area dataKey="v" name="Engagement %" stroke="#12121a" strokeWidth={3} fill="#ffe24a" /></AreaChart></ResponsiveContainer></div></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <H2 action={<Button sm variant="soft" onClick={simulate}>Simulate check-in</Button>}>At the gym now</H2>
          <ul className="space-y-2">
            {s.checkedIn && <li className="flex items-center gap-3 rounded-full bg-mint p-2 pr-4"><Avatar id="alex" size={36} /><strong className="flex-1">{s.profile.name}</strong><MapPin size={15} />Just now</li>}
            {arrivals.slice(0, 5).map(([id, t]) => <li key={id} className="flex items-center gap-3 rounded-full bg-app p-2 pr-4"><Avatar id={id} size={36} /><a href={'#/profile/' + id} className="flex-1 font-bold">{byId(id).name}</a><span className="text-sm tabular-nums text-mute">{t}</span></li>)}
          </ul>
        </Card>
        <Card>
          <H2>Member community</H2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">{MEMBERS.filter((m) => m.gym === GYMS[0]).map((m) => <li key={m.id}><a href={'#/profile/' + m.id} className="flex flex-col items-center text-center"><Avatar id={m.id} size={56} /><span className="mt-1 text-sm font-bold leading-tight">{m.name}</span></a></li>)}</ul>
        </Card>
      </div>
      <Card tone="ink" className="relative overflow-hidden">
        <Shape kind="ring" color="yellow" size={90} className="absolute -right-3 -top-3" />
        <H2>Challenges</H2>
        <ul className="space-y-4">{s.challenges.filter((c) => c.kind === 'Club').map((c) => (
          <li key={c.id}><p className="mb-1 flex justify-between gap-2"><strong>{c.title}</strong><span className="text-sm text-white/70">{num(c.done)} / {num(c.goal)} {c.unit}</span></p><Bar value={(c.done / c.goal) * 100} track="bg-white/15" className="bg-lemon" /></li>
        ))}</ul>
        <Button variant="lemon" sm className="mt-4" onClick={() => act.post({ caption: `${GYMS[0]}: our December challenge is live. Join in.`, art: 3 })}>Announce in feed</Button>
      </Card>
      <Modal open={creating} onClose={() => setCreating(false)} title="New club challenge">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (name.trim() && goal > 0) create() }}>
          <label className="block text-sm font-bold">Name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="January Kickstart" className={field + ' mt-1 text-base'} /></label>
          <label className="block text-sm font-bold">Workout goal<input type="number" min="1" required value={goal} onChange={(e) => setGoal(+e.target.value)} className={field + ' mt-1 text-base'} /></label>
          <Button type="submit" className="w-full">Publish challenge</Button>
        </form>
      </Modal>
    </div>
  )
}
