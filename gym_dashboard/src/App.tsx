import { motion } from 'framer-motion'
import {
  Building2, CalendarCheck, ChevronsUpDown, CreditCard, ClipboardList, Dumbbell, House, IndianRupee, LayoutGrid, LogOut, Megaphone, MessageSquareText, MessagesSquare, Newspaper, QrCode, ShieldCheck, UserRoundCheck, Users, UsersRound, type LucideIcon,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { signOut, useMe, useSignedIn } from './api'
import { useGym, useGymId, useWritable } from './gym'
import { chooseGym, ownedGyms, useRoute } from './lib'
import Login from './pages/Login'
import { Avatar, Button, Card, ErrorBox, Logo, Mark, Modal, Spinner, Toasts } from './ui'

const Today = lazy(() => import('./pages/Today'))
const Members = lazy(() => import('./pages/Members'))
const MemberPage = lazy(() => import('./pages/MemberPage'))
const Import = lazy(() => import('./pages/Import'))
const Requests = lazy(() => import('./pages/Requests'))
const Attendance = lazy(() => import('./pages/Attendance'))
const Fees = lazy(() => import('./pages/Fees'))
const Reminders = lazy(() => import('./pages/Reminders'))
const Trainers = lazy(() => import('./pages/Trainers'))
const Groups = lazy(() => import('./pages/Groups'))
const Templates = lazy(() => import('./pages/Templates'))
const Notices = lazy(() => import('./pages/Notices'))
const Community = lazy(() => import('./pages/Community'))
const GymPosts = lazy(() => import('./pages/GymPosts'))
const Lifts = lazy(() => import('./pages/Lifts'))
const GymSettings = lazy(() => import('./pages/GymSettings'))
const Billing = lazy(() => import('./pages/Billing'))
const CheckInScreen = lazy(() => import('./pages/CheckInScreen'))
const CreateGym = lazy(() => import('./pages/CreateGym'))
const SetupProfile = lazy(() => import('./pages/SetupProfile'))
const AdminApp = lazy(() => import('./admin/AdminApp'))

type NavItem = [path: string, label: string, icon: LucideIcon]
const NAV: NavItem[] = [
  ['/', 'Today', House],
  ['/members', 'Members', Users],
  ['/requests', 'Join requests', UserRoundCheck],
  ['/attendance', 'Attendance', CalendarCheck],
  ['/fees', 'Fees', IndianRupee],
  ['/reminders', 'Fee reminders', MessageSquareText],
  ['/trainers', 'Trainers', UsersRound],
  ['/templates', 'Plans', ClipboardList],
  ['/notices', 'Notices', Megaphone],
  ['/posts', 'Posts', Newspaper],
  ['/community', 'Gym chat', MessagesSquare],
  ['/lifts', 'Lifts', Dumbbell],
  ['/gym', 'Gym settings', Building2],
  ['/billing', 'Plan & billing', CreditCard],
  ['/qr', 'Check-in screen', QrCode],
]

function page(parts: string[], params: URLSearchParams) {
  const [a = '', b] = parts
  switch (a) {
    case '': return <Today />
    case 'members': return b === 'import' ? <Import /> : b ? <MemberPage key={b} memberId={b} tab={params.get('tab') ?? 'overview'} /> : <Members />
    case 'requests': return <Requests />
    case 'attendance': return <Attendance />
    case 'fees': return <Fees tab={b ?? 'all'} feeId={params.get('fee')} />
    case 'reminders': return <Reminders />
    case 'trainers': return b === 'groups' ? <Groups groupId={parts[2]} /> : <Trainers trainerId={b} />
    case 'templates': return <Templates kind={b === 'diet' ? 'DIET' : 'WORKOUT'} templateId={parts[2]} />
    case 'notices': return <Notices />
    case 'community': return <Community />
    case 'posts': return <GymPosts />
    case 'lifts': return <Lifts />
    case 'gym': return <GymSettings />
    case 'billing': return <Billing />
    case 'new-gym': return <CreateGym />
    default: return <Card><h1 className="text-2xl font-extrabold">Page not found</h1><Button className="mt-3" onClick={() => { window.location.hash = '/' }}>Back to Today</Button></Card>
  }
}

function GymSwitcher({ onDone }: { onDone?: () => void }) {
  const { data: me } = useMe()
  const gymId = useGymId()
  const gyms = ownedGyms(me)
  return (
    <ul className="space-y-1">
      {gyms.map((g) => (
        <li key={g.gymId}><button type="button" aria-current={g.gymId === gymId || undefined} onClick={() => { chooseGym(g.gymId); onDone?.(); window.location.hash = '/' }}
          className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-left font-bold ${g.gymId === gymId ? 'bg-ink text-white' : 'bg-white hover:bg-white/70'}`}><Building2 size={18} />{g.gymName}</button></li>
      ))}
      <li><a href="#/new-gym" onClick={onDone} className="flex min-h-12 items-center gap-3 rounded-2xl px-4 font-bold text-mute hover:text-ink">+ Create another gym</a></li>
    </ul>
  )
}

function Shell({ parts, params }: { parts: string[]; params: URLSearchParams }) {
  const { data: me } = useMe()
  const gym = useGym()
  const { why } = useWritable()
  const [menu, setMenu] = useState(false)
  const [gyms, setGyms] = useState(false)
  const section = `/${parts[0] ?? ''}`
  const pending = gym.data?.pendingJoinRequests ?? 0
  const sub = gym.data?.subscription
  const navLink = ([path, label, Icon]: NavItem, onClick?: () => void) => (
    <a key={path} href={`#${path}`} onClick={onClick} aria-current={section === path ? 'page' : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-bold transition ${section === path ? 'bg-white text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
      <Icon size={19} /><span className="flex-1">{label}</span>
      {path === '/requests' && pending > 0 && <span className="rounded-full bg-lemon px-2 text-xs text-ink">{pending}</span>}
    </a>
  )
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen shrink-0 p-3 lg:block">
        <div className="flex h-full w-60 flex-col gap-1 rounded-[36px] bg-ink p-3 text-white">
          <a href="#/" className="mb-1 px-3 py-2"><Logo size={22} color="#ffffff" dot="#ffe24a" /></a>
          <button type="button" onClick={() => setGyms(true)} className="mb-2 flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2.5 text-left hover:bg-white/15">
            <span className="min-w-0 flex-1"><span className="block text-xs text-white/60">Managing</span><span className="block truncate font-bold">{gym.data?.name ?? '…'}</span></span><ChevronsUpDown size={16} />
          </button>
          <nav aria-label="Main" className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto">{NAV.map((n) => navLink(n))}</nav>
          {me?.platformRole === 'ADMIN' && <a href="#/admin" className="flex min-h-11 items-center gap-3 rounded-full bg-lav px-4 text-sm font-extrabold text-ink"><ShieldCheck size={19} />CALFIT admin</a>}
          <div className="mt-2 flex items-center gap-2 rounded-2xl bg-white/10 p-2">
            <Avatar name={me?.name} url={me?.avatarUrl} size={34} />
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{me?.name ?? me?.email}</span>
            <button type="button" aria-label="Sign out" title="Sign out" onClick={() => void signOut()} className="grid size-9 place-items-center rounded-full hover:bg-white/15"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:px-6 lg:px-8 lg:pb-10 lg:pt-6">
        <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
          <a href="#/"><Logo size={20} /></a>
          <button type="button" onClick={() => setGyms(true)} className="flex min-w-0 items-center gap-1 rounded-full border border-line bg-white px-4 py-2 text-sm font-bold"><span className="truncate">{gym.data?.name ?? '…'}</span><ChevronsUpDown size={14} /></button>
        </div>
        {why && <p role="status" className="mb-4 rounded-2xl bg-danger-wash p-3 text-sm font-bold text-danger">{why}{sub?.status === 'READ_ONLY' && section !== '/billing' && <a href="#/billing" className="ml-2 underline">Pay now</a>}</p>}
        {sub?.status === 'TRIAL' && sub.trialDaysLeft !== null && sub.trialDaysLeft <= 14 && <p className="mb-4 rounded-2xl bg-lemon p-3 text-sm font-bold">Free trial: {sub.trialDaysLeft} {sub.trialDaysLeft === 1 ? 'day' : 'days'} left.{section !== '/billing' && <a href="#/billing" className="ml-2 underline">Choose a plan</a>}</p>}
        {sub?.status === 'GRACE' && <p className="mb-4 rounded-2xl bg-sun p-3 text-sm font-bold">Your subscription has ended. Renew soon to keep making changes.{section !== '/billing' && <a href="#/billing" className="ml-2 underline">Renew now</a>}</p>}
        <motion.div key={parts.join('/')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="mx-auto max-w-[1280px]">
          <Suspense fallback={<Spinner />}>{gym.error ? <ErrorBox error={gym.error} onRetry={gym.refetch} /> : page(parts, params)}</Suspense>
        </motion.div>
      </main>

      <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md justify-between rounded-full bg-ink p-2 lg:hidden">
        {NAV.slice(0, 4).map(([path, label, Icon]) => <a key={path} href={`#${path}`} aria-label={label} aria-current={section === path ? 'page' : undefined} className={`grid size-14 place-items-center rounded-full ${section === path ? 'bg-white text-ink' : 'text-white'}`}><Icon size={22} /></a>)}
        <button type="button" aria-label="All pages" onClick={() => setMenu(true)} className="relative grid size-14 place-items-center rounded-full text-white"><LayoutGrid size={22} />{pending > 0 && <span className="absolute right-3 top-3 size-2.5 rounded-full bg-lemon" />}</button>
      </nav>
      <Modal open={menu} onClose={() => setMenu(false)} title="All pages">
        {me?.platformRole === 'ADMIN' && <a href="#/admin" onClick={() => setMenu(false)} className="mb-3 flex min-h-12 items-center justify-center gap-2 rounded-3xl bg-lav font-extrabold"><ShieldCheck size={18} />CALFIT admin</a>}
        <ul className="grid grid-cols-3 gap-2">{NAV.map(([path, label, Icon]) => <li key={path}><a href={`#${path}`} onClick={() => setMenu(false)} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-3xl px-1 text-center text-xs font-bold ${section === path ? 'bg-ink text-white' : 'bg-white'}`}><Icon size={20} />{label}</a></li>)}</ul>
        <Button variant="light" className="mt-4 w-full" icon={LogOut} onClick={() => void signOut()}>Sign out</Button>
      </Modal>
      <Modal open={gyms} onClose={() => setGyms(false)} title="Your gyms"><GymSwitcher onDone={() => setGyms(false)} /></Modal>
    </div>
  )
}

function NoGym() {
  const { data: me } = useMe()
  const member = me?.gyms.some((g) => g.status === 'ACTIVE')
  return (
    <main className="min-h-screen bg-page p-4 md:p-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between"><Logo size={24} /><Button variant="light" sm icon={LogOut} onClick={() => void signOut()}>Sign out</Button></div>
        <Suspense fallback={<Spinner />}><CreateGym intro={member ? 'You are not the owner of a gym yet. This dashboard is for gym owners: create your gym to start.' : 'Set up your gym to start. Your free trial starts today.'} /></Suspense>
      </div>
    </main>
  )
}

export default function App() {
  const signedIn = useSignedIn((s) => s.signedIn)
  const { parts, params } = useRoute()
  const me = useMe()
  let body
  if (!signedIn) body = <Login />
  else if (me.error) body = <main className="grid min-h-screen place-items-center p-4"><div className="w-full max-w-md space-y-3"><ErrorBox error={me.error} onRetry={me.refetch} /><Button variant="light" className="w-full" onClick={() => void signOut()}>Sign out</Button></div></main>
  else if (!me.data) body = <main className="grid min-h-screen place-items-center"><span className="flex flex-col items-center gap-3"><Mark size={56} /><Spinner label="Loading your gyms. The first load can take up to a minute." /></span></main>
  // CALFIT admins: the admin panel at #/admin, and as the start page when they own no gym.
  else if (me.data.platformRole === 'ADMIN' && (parts[0] === 'admin' || (!parts.length && !ownedGyms(me.data).length))) body = <Suspense fallback={<Spinner />}><AdminApp parts={parts.length ? parts : ['admin']} params={params} /></Suspense>
  else if (!me.data.profileCompleted && !ownedGyms(me.data).length) body = <Suspense fallback={<Spinner />}><SetupProfile me={me.data} /></Suspense>
  else if (parts[0] === 'qr' && ownedGyms(me.data).length) body = <Suspense fallback={<Spinner />}><CheckInScreen /></Suspense>
  else if (!ownedGyms(me.data).length) body = <NoGym />
  else body = <Shell parts={parts} params={params} />
  return <><Toasts />{body}</>
}
