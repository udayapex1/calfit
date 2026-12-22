import { motion } from 'framer-motion'
import { ArrowRight, BarChart3, Check, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Avatar, Cluster, Faces, Shape } from '../components/art'
import { AppIcon, Logo } from '../components/logo'
import { Phone } from '../components/phone'
import { Button, field, Tabs } from '../components/ui'
import { go } from '../lib'
import { useStore } from '../store'

const Reveal = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6, ease: 'easeOut' }}>{children}</motion.div>
)
const jump = (id: string) => document.getElementById(id)?.scrollIntoView()

function Feature({ id, tone, title, text, points, to, cta, children, flip }: { id: string; tone: string; title: string; text: string; points: string[]; to: string; cta: string; children: ReactNode; flip?: boolean }) {
  return (
    <section id={id} className="mx-auto max-w-6xl px-4 py-6">
      <Reveal className={`grid items-center gap-8 overflow-hidden rounded-[44px] p-6 sm:p-10 lg:grid-cols-2 ${tone}`}>
        <div className={flip ? 'lg:order-2' : ''}>
          <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{title}</h2>
          <p className="mt-4 max-w-md text-lg">{text}</p>
          <ul className="mt-5 space-y-2">{points.map((p) => <li key={p} className="flex items-center gap-3 font-bold"><span className="grid size-6 place-items-center rounded-full bg-ink text-white"><Check size={14} /></span>{p}</li>)}</ul>
          <Button className="mt-6" onClick={() => go(to)}>{cta}<ArrowRight size={17} /></Button>
        </div>
        <div className="flex justify-center">{children}</div>
      </Reveal>
    </section>
  )
}

export function Landing() {
  return (
    <div className="min-h-screen overflow-x-clip bg-page">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
        <Logo />
        <nav aria-label="Page sections" className="hidden gap-1 rounded-full bg-white/60 p-1 md:flex">
          {[['showcase', 'Product'], ['community', 'Community'], ['tracking', 'Tracking'], ['compete', 'Challenges'], ['gyms', 'For gyms']].map(([id, l]) => <button key={id} type="button" onClick={() => jump(id)} className="min-h-10 rounded-full px-4 text-sm font-bold hover:bg-white">{l}</button>)}
        </nav>
        <Button sm onClick={() => go('/login')}>Sign in</Button>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 lg:grid-cols-[1.15fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <h1 className="text-5xl font-extrabold leading-[0.98] tracking-tighter sm:text-7xl">Fitness Hits Different Together.</h1>
          <p className="mt-5 max-w-md text-xl">Your workouts. Your people. Your progress. Welcome to ONE CLUB.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button onClick={() => go('/login/signup')}>Join the Club<ArrowRight size={17} /></Button><Button variant="light" onClick={() => go('/feed')}>Explore the Community</Button></div>
          <div className="mt-8 flex items-center gap-3"><Faces ids={['priya', 'maya', 'jo', 'marcus', 'nina']} size={40} /><p className="text-sm font-bold">Demo mode. No account needed.</p></div>
        </motion.div>
        <div className="relative flex justify-center">
          <motion.div className="absolute -left-4 top-6 max-sm:hidden" animate={{ y: [0, -14, 0] }} transition={{ duration: 6, repeat: Infinity }}><Shape kind="ring" color="orange" size={130} rotate={18} /></motion.div>
          <motion.div className="absolute -right-2 bottom-16 z-10" animate={{ y: [0, 12, 0] }} transition={{ duration: 7, repeat: Infinity }}><Shape kind="block" color="mauve" size={110} rotate={-12} /></motion.div>
          <div className="absolute bottom-0 left-4 z-10 max-sm:hidden"><Shape kind="ring" color="yellow" size={84} /></div>
          <motion.div initial={{ rotate: 0 }} animate={{ rotate: -4 }} transition={{ delay: 0.3 }}><Phone screen="dashboard" /></motion.div>
        </div>
      </section>

      <div className="rounded-t-[48px] bg-app pb-10 pt-12">
        <section id="showcase" className="mx-auto max-w-6xl px-4 pb-6">
          <Reveal>
            <h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-5xl">More than a workout.</h2>
            <p className="mx-auto mt-3 max-w-lg text-center text-lg text-mute">One app for training, progress and the people you train with.</p>
            <div className="no-scrollbar mt-8 flex snap-x gap-5 overflow-x-auto pb-8 lg:justify-center">{(['dashboard', 'tracker', 'feed', 'board'] as const).map((s) => <div key={s} className="snap-center"><Phone screen={s} /></div>)}</div>
          </Reveal>
        </section>
        <Feature id="community" tone="bg-sun" title="Your fitness. Your people." text="A feed made of real training: sessions, records, streaks and the comments that keep you coming back." points={['Share workout summaries and photos', 'Follow and message members', 'Check in at your gym']} to="/feed" cta="Open the feed"><Phone screen="feed" /></Feature>
        <Feature flip id="tracking" tone="bg-sky" title="Log the work. See the gain." text="Sets, reps and weight in two taps, with a rest timer that starts itself and records that update as you lift." points={['Workout and rest timers', 'Personal records and history', 'Volume calculated for you']} to="/workout" cta="Try a workout"><Phone screen="tracker" /></Feature>
        <Feature id="compete" tone="bg-lav" title="Your next level starts here." text="Club Score ranks more than attendance. Strength progress and personal improvement count, so anyone can climb." points={['Weekly and monthly boards', 'Club challenges and badges', 'A published scoring formula']} to="/leaderboard" cta="See the leaderboard"><Phone screen="board" /></Feature>
        <section id="gyms" className="mx-auto max-w-6xl px-4 py-6">
          <Reveal className="relative overflow-hidden rounded-[44px] bg-ink p-6 text-white sm:p-10">
            <div className="absolute -right-10 -top-6 opacity-90 max-md:hidden"><Cluster scale={1.2} /></div>
            <h2 className="max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Stronger together. Partner your gym.</h2>
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {([[Users, 'Member community', 'Give members a reason to show up for each other.'], [BarChart3, 'Live gym insight', 'Check-ins, busy hours and engagement in one view.'], [Check, 'Coach tools', 'Assign plans and follow member progress.']] as const).map(([I, t, d]) => <div key={t} className="rounded-3xl bg-white/10 p-5"><I /><h3 className="mt-3 text-xl font-bold">{t}</h3><p className="mt-1 text-white/75">{d}</p></div>)}
            </div>
            <Button variant="lemon" className="mt-6" onClick={() => go('/gym')}>View the gym dashboard</Button>
          </Reveal>
        </section>
        <section className="mx-auto max-w-6xl px-4 py-6">
          <Reveal className="rounded-[44px] bg-rose px-6 py-14 text-center">
            <div className="flex justify-center"><AppIcon size={84} bg="#12121a" fg="#ffffff" dot="#ffe24a" /></div>
            <h2 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-6xl">Welcome to ONE CLUB</h2>
            <p className="mt-3 text-lg">One community. One goal. One stronger version of yourself.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3"><Button onClick={() => go('/login/signup')}>Join the Club</Button><Button variant="light" onClick={() => go('/brand')}>Brand kit</Button></div>
          </Reveal>
        </section>
        <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-6 text-sm text-mute"><Logo size={18} /><p>Product demo. People, gyms and numbers are fictional.</p></footer>
      </div>
    </div>
  )
}

export function Auth({ signup }: { signup: boolean }) {
  const { set, toast } = useStore()
  const [mode, setMode] = useState<'Log in' | 'Sign up'>(signup ? 'Sign up' : 'Log in')
  const [name, setName] = useState('')
  const enter = (to: string, msg: string) => { toast(msg); go(to) }
  return (
    <div className="grid min-h-screen place-items-center bg-page p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[40px] bg-app shadow-xl md:grid-cols-2">
        <div className="relative flex flex-col justify-between gap-6 bg-lav p-8 max-md:hidden">
          <a href="#/"><Logo /></a>
          <div className="flex justify-center"><Cluster scale={1.3} /></div>
          <p className="text-3xl font-extrabold leading-tight">Show up.<br />Stack days.</p>
        </div>
        <div className="space-y-4 p-6 sm:p-8">
          <a href="#/" className="inline-block md:hidden"><Logo /></a>
          <h1 className="text-3xl font-extrabold">{mode === 'Log in' ? 'Welcome back' : 'Join the Club'}</h1>
          <Tabs label="Account" items={['Log in', 'Sign up'] as const} value={mode} onChange={setMode} />
          {/* demo only: nothing typed here is stored or sent, except the display name */}
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (mode === 'Sign up' && name.trim()) set((c) => ({ profile: { ...c.profile, name: name.trim() } })); enter('/app', mode === 'Sign up' ? 'Account created (demo)' : 'Signed in (demo)') }}>
            {mode === 'Sign up' && <label className="block text-sm font-bold">Name<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={field + ' mt-1 text-base'} /></label>}
            <label className="block text-sm font-bold">Email<input type="email" required autoComplete="off" placeholder="you@example.com" className={field + ' mt-1 text-base'} /></label>
            <p className="text-xs text-mute">Demo screen. No password is needed and your email is not stored.</p>
            <Button type="submit" className="w-full">{mode === 'Log in' ? 'Log in' : 'Create account'}</Button>
          </form>
          <p className="text-sm font-bold">Or explore with a demo account</p>
          <div className="space-y-2">
            {([['alex', 'Alex Morgan', 'Member', '/app'], ['maya', 'Maya Torres', 'Trainer', '/trainers'], ['sam', 'Northside Strength', 'Gym owner', '/gym']] as const).map(([id, n, role, to]) => (
              <button key={role} type="button" onClick={() => enter(to, `Exploring as ${role.toLowerCase()}`)} className="flex w-full items-center gap-3 rounded-full border border-line bg-white p-2 pr-4 text-left hover:border-ink"><Avatar id={id} /><span className="flex-1"><strong className="block leading-tight">{n}</strong><span className="text-sm text-mute">{role}</span></span><ArrowRight size={17} /></button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
