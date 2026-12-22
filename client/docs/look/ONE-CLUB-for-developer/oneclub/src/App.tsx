import { AnimatePresence, motion } from 'framer-motion'
import { BarChart3, Bell, Building2, Dumbbell, Flag, House, LayoutGrid, MessageCircle, Palette, Settings, User, Users, Newspaper, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Avatar } from './components/art'
import { Logo, Mark } from './components/logo'
import { Button, Card, Modal } from './components/ui'
import { go, useRoute } from './lib'
import { Messages, Notifications, SettingsPage } from './pages/Account'
import { Challenges, Leaderboard } from './pages/Compete'
import Dashboard from './pages/Dashboard'
import Feed from './pages/Feed'
import Profile from './pages/Profile'
import { Auth, Landing } from './pages/Public'
import { Gym, Trainers } from './pages/Staff'
import Workout from './pages/Workout'
import { useStore } from './store'

const Brand = lazy(() => import('./pages/Brand'))

const NAV: [path: string, label: string, icon: LucideIcon][] = [
  ['/app', 'Dashboard', House], ['/feed', 'Community', Newspaper], ['/workout', 'Workout', Dumbbell], ['/leaderboard', 'Leaderboard', BarChart3],
  ['/challenges', 'Challenges', Flag], ['/trainers', 'Trainers', Users], ['/gym', 'Gym', Building2], ['/messages', 'Messages', MessageCircle],
  ['/notifications', 'Notifications', Bell], ['/profile/alex', 'Profile', User], ['/settings', 'Settings', Settings], ['/brand', 'Brand kit', Palette],
]

function Toasts() {
  const { toasts } = useStore()
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3">
      <AnimatePresence>{toasts.map((t) => <motion.p key={t.id} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="rounded-full bg-ink px-5 py-3 text-sm font-bold text-white shadow-xl">{t.text}</motion.p>)}</AnimatePresence>
    </div>
  )
}

function page(section: string, id?: string) {
  switch (section) {
    case 'app': return <Dashboard />
    case 'feed': return <Feed />
    case 'profile': return <Profile key={id} id={id ?? 'alex'} />
    case 'workout': return <Workout />
    case 'leaderboard': return <Leaderboard />
    case 'challenges': return <Challenges />
    case 'trainers': return <Trainers />
    case 'gym': return <Gym />
    case 'messages': return <Messages key={id} id={id} />
    case 'notifications': return <Notifications />
    case 'settings': return <SettingsPage />
    case 'brand': return <Suspense fallback={<p>Loading brand kit</p>}><Brand /></Suspense>
    default: return <Card><h1 className="text-2xl font-extrabold">Page not found</h1><Button className="mt-3" onClick={() => go('/app')}>Back to dashboard</Button></Card>
  }
}

function Shell({ section, id }: { section: string; id?: string }) {
  const { s, set, toast } = useStore()
  const [menu, setMenu] = useState(false)
  const unread = s.notifs.filter((n) => !n.read).length
  const active = (path: string) => path.split('/')[1] === section && (section !== 'profile' || id === 'alex')

  // one simulated live notification per demo
  useEffect(() => {
    if (!s.settings.push || s.notifs.some((n) => n.id === 'live')) return
    const t = setTimeout(() => {
      set((c) => ({ notifs: [{ id: 'live', by: 'priya', text: 'just checked in at Northside Strength.', ago: 'Now', read: false, to: '/feed' }, ...c.notifs] }))
      toast('Priya just checked in')
    }, 15000)
    return () => clearTimeout(t)
  }, [s.settings.push, s.notifs, set, toast])

  const tabs: [string, string, LucideIcon][] = [['/app', 'Home', House], ['/feed', 'Community', Newspaper], ['/workout', 'Workout', Dumbbell], ['/leaderboard', 'Ranks', BarChart3]]
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen shrink-0 p-3 md:block">
        <div className="flex h-full w-[72px] flex-col gap-1 rounded-[36px] bg-ink p-2 text-white lg:w-56 lg:p-3">
          <a href="#/" aria-label="ONE CLUB home" className="mb-2 flex justify-center py-2 lg:justify-start lg:px-3"><span className="hidden lg:block"><Logo size={22} color="#ffffff" dot="#ffe24a" /></span><span className="lg:hidden"><Mark color="#ffffff" dot="#ffe24a" /></span></a>
          <nav aria-label="Main" className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto">
            {NAV.map(([path, label, Icon]) => (
              <a key={path} href={'#' + path} aria-label={label} title={label} aria-current={active(path) ? 'page' : undefined} className={`flex min-h-11 items-center justify-center gap-3 rounded-full text-sm font-bold transition lg:justify-start lg:px-4 ${active(path) ? 'bg-white text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                <Icon size={19} /><span className="hidden lg:inline">{label}</span>
                {path === '/notifications' && unread > 0 && <span className="ml-auto hidden rounded-full bg-lemon px-2 text-xs text-ink lg:inline">{unread}</span>}
              </a>
            ))}
          </nav>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-5 md:pb-8 lg:px-7 lg:pt-6">
        {section !== 'app' && (
          <div className="mb-3 flex items-center justify-between md:hidden"><a href="#/app"><Logo size={20} /></a><a href="#/notifications" aria-label={`Notifications, ${unread} unread`} className="relative grid size-11 place-items-center rounded-full border border-line bg-white"><Bell size={19} />{unread > 0 && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-ink" />}</a></div>
        )}
        <motion.div key={section + (id ?? '')} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="mx-auto max-w-[1240px]">{page(section, id)}</motion.div>
      </main>

      <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md justify-between rounded-full bg-ink p-2 md:hidden">
        {tabs.map(([path, label, Icon]) => <a key={path} href={'#' + path} aria-label={label} aria-current={active(path) ? 'page' : undefined} className={`grid size-14 place-items-center rounded-full ${active(path) ? 'bg-white text-ink' : 'text-white'}`}><Icon size={22} /></a>)}
        <button type="button" aria-label="More pages" onClick={() => setMenu(true)} className="relative grid size-14 place-items-center rounded-full text-white"><LayoutGrid size={22} />{unread > 0 && <span className="absolute right-3 top-3 size-2.5 rounded-full bg-lemon" />}</button>
      </nav>
      <Modal open={menu} onClose={() => setMenu(false)} title="More">
        <div className="mb-3 flex items-center gap-3"><Avatar id="alex" /><strong>{s.profile.name}</strong></div>
        <ul className="grid grid-cols-3 gap-2">{NAV.map(([path, label, Icon]) => <li key={path}><a href={'#' + path} onClick={() => setMenu(false)} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-3xl text-xs font-bold ${active(path) ? 'bg-ink text-white' : 'bg-white'}`}><Icon size={20} />{label}</a></li>)}</ul>
      </Modal>
    </div>
  )
}

export default function App() {
  const [, section = '', id] = useRoute().split('/')
  return (
    <>
      <Toasts />
      {section === '' ? <Landing /> : section === 'login' ? <Auth key={id} signup={id === 'signup'} /> : <Shell section={section} id={id} />}
    </>
  )
}
