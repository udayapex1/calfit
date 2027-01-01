import { motion } from 'framer-motion'
import { ArrowLeft, Building2, Flag, History, Inbox, LayoutDashboard, LogOut, ShieldCheck, Users, type LucideIcon } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { signOut, useMe } from '../api'
import { ownedGyms } from '../lib'
import { Avatar, Button, Card, Logo, Spinner } from '../ui'

const Overview = lazy(() => import('./Overview'))
const Gyms = lazy(() => import('./Gyms'))
const GymDetail = lazy(() => import('./GymDetail'))
const Users_ = lazy(() => import('./Users'))
const UserDetail = lazy(() => import('./UserDetail'))
const Reports = lazy(() => import('./Reports'))
const Activity = lazy(() => import('./Activity'))
const Demos = lazy(() => import('./Demos'))

type NavItem = [path: string, label: string, icon: LucideIcon]
const NAV: NavItem[] = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/demos', 'Demo requests', Inbox],
  ['/admin/gyms', 'Gyms', Building2],
  ['/admin/users', 'People', Users],
  ['/admin/reports', 'Reports', Flag],
  ['/admin/activity', 'Admin log', History],
]

function page(parts: string[], params: URLSearchParams) {
  const [, a = '', b] = parts
  switch (a) {
    case '': return <Overview />
    case 'gyms': return b ? <GymDetail key={b} gymId={b} /> : <Gyms plan={params.get('plan') ?? ''} />
    case 'users': return b ? <UserDetail key={b} userId={b} /> : <Users_ />
    case 'reports': return <Reports />
    case 'activity': return <Activity />
    case 'demos': return <Demos />
    default: return <Card><h1 className="text-2xl font-extrabold">Page not found</h1><Button className="mt-3" onClick={() => { window.location.hash = '/admin' }}>Back to overview</Button></Card>
  }
}

// The CALFIT admin panel. Only shown to platformRole ADMIN; the API checks the role on every request too.
export default function AdminApp({ parts, params }: { parts: string[]; params: URLSearchParams }) {
  const { data: me } = useMe()
  const section = `/${parts.slice(0, 2).join('/')}`
  const hasGym = ownedGyms(me).length > 0
  const navLink = ([path, label, Icon]: NavItem) => (
    <a key={path} href={`#${path}`} aria-current={section === path ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-bold transition ${section === path ? 'bg-white text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
      <Icon size={19} /><span className="flex-1">{label}</span>
    </a>
  )
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen shrink-0 p-3 lg:block">
        <div className="flex h-full w-60 flex-col gap-1 rounded-[36px] bg-ink p-3 text-white">
          <a href="#/admin" className="mb-1 px-3 py-2"><Logo size={22} color="#ffffff" dot="#b7a0fb" /></a>
          <p className="mb-2 flex items-center gap-2 rounded-2xl bg-lav px-3 py-2.5 text-sm font-extrabold text-ink"><ShieldCheck size={17} />CALFIT admin</p>
          <nav aria-label="Admin" className="flex-1 space-y-0.5">{NAV.map(navLink)}</nav>
          {hasGym && <a href="#/" className="flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-bold text-white/70 hover:bg-white/10 hover:text-white"><ArrowLeft size={19} />My gym dashboard</a>}
          <div className="mt-2 flex items-center gap-2 rounded-2xl bg-white/10 p-2">
            <Avatar name={me?.name} url={me?.avatarUrl} size={34} />
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{me?.name ?? me?.email}</span>
            <button type="button" aria-label="Sign out" title="Sign out" onClick={() => void signOut()} className="grid size-9 place-items-center rounded-full hover:bg-white/15"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-6 lg:px-8 lg:pb-10 lg:pt-6">
        <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
          <a href="#/admin"><Logo size={20} /></a>
          <span className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-lav px-3 py-1.5 text-sm font-extrabold"><ShieldCheck size={15} />Admin</span>
            {hasGym && <a href="#/" aria-label="My gym dashboard" className="grid size-10 place-items-center rounded-full border border-line bg-white"><ArrowLeft size={17} /></a>}
            <button type="button" aria-label="Sign out" onClick={() => void signOut()} className="grid size-10 place-items-center rounded-full border border-line bg-white"><LogOut size={17} /></button>
          </span>
        </div>
        <motion.div key={parts.join('/')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mx-auto max-w-[1280px]">
          <Suspense fallback={<Spinner />}>{page(parts, params)}</Suspense>
        </motion.div>
      </main>

      <nav aria-label="Admin" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md justify-between rounded-full bg-ink p-2 lg:hidden">
        {NAV.map(([path, label, Icon]) => <a key={path} href={`#${path}`} aria-label={label} aria-current={section === path ? 'page' : undefined} className={`grid size-14 place-items-center rounded-full ${section === path ? 'bg-white text-ink' : 'text-white'}`}><Icon size={22} /></a>)}
      </nav>
    </div>
  )
}
