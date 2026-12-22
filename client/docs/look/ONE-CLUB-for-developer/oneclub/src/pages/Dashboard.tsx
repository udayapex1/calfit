import { ArrowRight, Check, Flame, MapPin, MessageCircle, Play, Search, Share2, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Bar as RBar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Avatar, Cluster, Faces, Shape } from '../components/art'
import { PostCard } from '../components/post'
import { Button, Card, field, H2, Modal, More, Tabs, Tag, TONE } from '../components/ui'
import { BADGES, byId, ME, MEMBERS, PLANS, SESSIONS, WEEK } from '../data'
import { go, num, useUnits } from '../lib'
import { ranking } from '../score'
import { useActions, useStore } from '../store'

const LIFTS = { 'Bench Press': [64, 66, 67, 69, 70, 72, 73, 75, 76, 77, 79, 80], 'Back Squat': [88, 91, 93, 95, 98, 100, 102, 104, 105, 107, 108, 110], Deadlift: [112, 116, 120, 122, 125, 128, 130, 132, 134, 136, 138, 140] }

export default function Dashboard() {
  const { s } = useStore()
  const act = useActions()
  const u = useUnits()
  const [day, setDay] = useState(13)
  const [lift, setLift] = useState<keyof typeof LIFTS>('Bench Press')
  const [search, setSearch] = useState(false)
  const [q, setQ] = useState('')
  const plan = PLANS.find((p) => p.title === s.plans[ME]) ?? PLANS[0]
  const sessions = SESSIONS.filter((x) => x.day === day)
  const board = ranking('week', 'all', 'score', s).map((r, i) => ({ ...r, rank: i + 1 }))
  // always keep your own row visible
  const top = board.slice(0, 4).some((r) => r.m.id === ME) ? board.slice(0, 4) : [...board.slice(0, 3), ...board.filter((r) => r.m.id === ME)]
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => ({ d, kg: u.show(s.week[i]) }))
  const tip = { contentStyle: { borderRadius: 16, border: '1px solid #dddde3', fontWeight: 700 }, cursor: { fill: '#12121a0d' } }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <header className="flex items-center gap-3">
          <a href="#/profile/alex" aria-label="Your profile"><Avatar id={ME} size={56} /></a>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-extrabold tracking-tight">Hello, {s.profile.name.split(' ')[0]}</h1>
            <p className="truncate text-mute">Today 13 Dec · {s.profile.gym}</p>
          </div>
          <button type="button" aria-label="Search members" onClick={() => setSearch(true)} className="grid size-12 place-items-center rounded-full border border-line bg-white"><Search size={20} /></button>
        </header>

        <Card tone="lav" className="relative flex min-h-52 items-center justify-between gap-2 overflow-hidden !p-6">
          <div className="relative z-10">
            <h2 className="text-4xl font-extrabold leading-[1.02] tracking-tight">Daily<br />challenge</h2>
            <p className="mt-2 font-semibold">{s.trainedToday ? 'Done for today. Streak extended.' : 'Finish your plan before 21:00'}</p>
            <div className="mt-3 flex items-center gap-3"><Faces ids={['priya', 'jo', 'marcus']} more={14} /><Button sm onClick={() => go('/challenges')}>Join in</Button></div>
          </div>
          <div className="pointer-events-none max-sm:absolute max-sm:-right-9 max-sm:-top-7">
            <div className="hidden sm:block"><Cluster /></div><div className="sm:hidden"><Cluster scale={0.6} /></div>
          </div>
        </Card>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-3" role="group" aria-label="Pick a day">
          {WEEK.map(([name, n]) => (
            <button key={n} type="button" aria-pressed={day === n} onClick={() => setDay(n)} className={`flex min-h-20 flex-col items-center justify-center rounded-full border transition ${day === n ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>
              <span aria-hidden="true" className={`mb-1 size-1.5 rounded-full ${SESSIONS.some((x) => x.day === n && s.booked.includes(x.id)) ? 'bg-current' : ''}`} />
              <span className={`text-sm ${day === n ? '' : 'text-mute'}`}>{name}</span><span className="text-lg font-bold">{n}</span>
            </button>
          ))}
        </div>

        <section>
          <H2 action={<More href="/workout">All workouts</More>}>Your plan</H2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card tone="sun" className="flex flex-col gap-3">
              <Tag className="self-start">{plan.level}</Tag>
              <div><h3 className="text-3xl font-bold">{plan.title}</h3><p className="mt-2 leading-relaxed">13 Dec · Today's workout<br />{plan.mins} min · {plan.moves.length} exercises<br />{plan.moves.slice(0, 2).map((m) => m[0]).join(', ')} and more</p></div>
              <div className="mt-auto flex items-center gap-3 pt-6">
                <Avatar id={plan.coach} size={44} ring />
                <span className="flex-1 leading-tight"><span className="block text-sm">Trainer</span><strong>{byId(plan.coach).name}</strong></span>
                <Button onClick={() => { if (!s.active) act.start(plan.title, plan.moves); go('/workout') }}><Play size={16} fill="currentColor" />{s.active ? 'Resume' : 'Start'}</Button>
              </div>
            </Card>
            <div className="flex flex-col gap-3">
              {sessions.length === 0 && <Card tone="sky" className="flex-1"><h3 className="text-2xl font-bold">Open floor</h3><p className="mt-1">No group session on this day.</p></Card>}
              {sessions.map((x) => (
                <Card key={x.id} tone="sky" className="relative flex-1 overflow-hidden">
                  <Shape kind="bowl" color="cream" size={100} className="absolute -right-4 top-10" /><Shape kind="ball" color="teal" size={42} className="absolute right-16 top-28" />
                  <Tag>{x.level}</Tag>
                  <h3 className="mt-3 text-2xl font-bold">{x.title}</h3>
                  <p className="relative leading-relaxed">{x.time}–{x.end}<br />{x.room} · {byId(x.coach).name.split(' ')[0]}</p>
                  <Button sm variant={s.booked.includes(x.id) ? 'ink' : 'light'} className="relative mt-3" onClick={() => act.book(x.id, x.title)}>{s.booked.includes(x.id) ? <><Check size={15} />Booked</> : 'Book spot'}</Button>
                </Card>
              ))}
              <Card tone="rose" className="flex items-center justify-around !py-4">
                {([
                  [MapPin, s.checkedIn ? 'Checked in' : 'Check in', () => act.checkIn(s.profile.gym)],
                  [MessageCircle, 'Message', () => go('/messages')],
                  [Share2, 'Share', () => act.post({ caption: 'On the wall: 80 kg bench press.', badge: '80 kg bench' })],
                ] as const).map(([Icon, label, fn]) => (
                  <button key={label} type="button" onClick={fn} className="flex flex-col items-center gap-1 text-xs font-bold"><span className="grid size-12 place-items-center rounded-full bg-white"><Icon size={20} /></span>{label}</button>
                ))}
              </Card>
            </div>
          </div>
        </section>

        <section aria-label="Your numbers" className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {([
            ['lemon', `${s.stats.streak} days`, 'Workout streak'], ['white', num(s.stats.month), 'Workouts this month'], ['white', u.w(s.stats.volume), 'Total volume lifted'],
            ['white', `${num(s.stats.calories)} kcal`, 'Burned this week (est.)'], ['white', num(s.stats.followers), 'Followers'], ['mint', `${s.stats.consistency}%`, 'Weekly consistency'],
          ] as const).map(([tone, v, k], i) => (
            <Card key={k} tone={tone} className="!p-4"><p className="flex items-center gap-1.5 text-2xl font-extrabold tracking-tight">{i === 0 && <Flame size={22} />}{v}</p><p className="text-sm text-mute">{k}</p></Card>
          ))}
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <Card>
            <H2 action={<Tag className="bg-mint"><TrendingUp size={13} />{u.w(s.week.reduce((a, b) => a + b, 0))}</Tag>}>This week</H2>
            <div className="h-52" role="img" aria-label="Weekly volume bar chart">
              <ResponsiveContainer><BarChart data={week}><CartesianGrid vertical={false} stroke="#eee" /><XAxis dataKey="d" tickLine={false} axisLine={false} /><Tooltip {...tip} formatter={(v) => [`${num(Number(v))} ${u.unit}`, 'Volume']} />
                <RBar dataKey="kg" radius={10}>{week.map((x, i) => <Cell key={x.d} fill={i === 6 ? '#ffbd59' : '#b7a0fb'} />)}</RBar></BarChart></ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <H2>Strength progress</H2>
            <Tabs label="Lift" items={Object.keys(LIFTS) as (keyof typeof LIFTS)[]} value={lift} onChange={setLift} />
            <div className="mt-2 h-40" role="img" aria-label={`Estimated one rep max for ${lift}, last 12 weeks`}>
              <ResponsiveContainer><LineChart data={LIFTS[lift].map((kg, i) => ({ w: `W${i + 1}`, v: u.show(kg) }))} margin={{ left: 4, right: 8, top: 8 }}><XAxis dataKey="w" tickLine={false} axisLine={false} interval={2} /><YAxis hide domain={['dataMin - 4', 'dataMax + 4']} /><Tooltip {...tip} formatter={(v) => [`${v} ${u.unit}`, 'Est. 1RM']} />
                <Line dataKey="v" stroke="#12121a" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: '#ffe24a', stroke: '#12121a' }} /></LineChart></ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <aside className="min-w-0 space-y-5">
        <Card tone="ink">
          <H2 action={<a href="#/leaderboard" className="text-sm font-bold text-white/70 hover:text-white">Full board</a>}>Leaderboard</H2>
          <ol className="space-y-2">
            {top.map((r) => (
              <li key={r.m.id} className={`flex items-center gap-3 rounded-full p-1.5 pr-4 ${r.m.id === ME ? 'bg-white text-ink' : 'bg-white/10'}`}>
                <span className="w-6 text-center font-extrabold">{r.rank}</span><Avatar id={r.m.id} size={34} /><span className="flex-1 truncate font-bold">{r.m.id === ME ? 'You' : r.m.name}</span><strong>{r.value}</strong>
              </li>
            ))}
          </ol>
        </Card>
        <Card>
          <H2 action={<More href="/trainers">Coaches</More>}>Upcoming sessions</H2>
          <ul className="space-y-3">
            {SESSIONS.slice(1, 4).map((x) => (
              <li key={x.id} className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-app text-center text-sm font-extrabold leading-none">{WEEK.find((d) => d[1] === x.day)![0]}<br />{x.day}</span>
                <span className="min-w-0 flex-1 leading-tight"><strong className="block truncate">{x.title}</strong><span className="text-sm text-mute">{x.time} · {x.room}</span></span>
                <Button sm variant={s.booked.includes(x.id) ? 'ink' : 'soft'} onClick={() => act.book(x.id, x.title)}>{s.booked.includes(x.id) ? 'Booked' : 'Book'}</Button>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <H2 action={<More href="/profile/alex" />}>Achievements</H2>
          <div className="grid grid-cols-2 gap-2">
            {BADGES.map((b) => (
              <button key={b.id} type="button" onClick={() => act.post({ caption: `Unlocked: ${b.title}.`, badge: b.title })} className={`rounded-3xl p-3 text-left ${TONE[b.tone]}`}>
                <strong className="block leading-tight">{b.title}</strong><span className="text-xs">Tap to share</span>
              </button>
            ))}
          </div>
        </Card>
        <section>
          <H2 action={<More href="/feed">Open feed <ArrowRight size={14} className="inline" /></More>}>From your club</H2>
          <div className="space-y-3">{s.posts.slice(0, 2).map((p) => <PostCard key={p.id} p={p} />)}</div>
        </section>
      </aside>

      <Modal open={search} onClose={() => setSearch(false)} title="Find members">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or gym" aria-label="Search members" className={field} />
        <ul className="mt-3 space-y-1">
          {MEMBERS.filter((m) => m.id !== ME && (m.name + m.gym).toLowerCase().includes(q.toLowerCase())).map((m) => (
            <li key={m.id}><a href={'#/profile/' + m.id} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-white"><Avatar id={m.id} /><span><strong className="block">{m.name}</strong><span className="text-sm text-mute">{m.gym}</span></span></a></li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}
