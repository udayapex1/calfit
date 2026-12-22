import { ArrowLeft, Bell, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/art'
import { Button, Card, field, H2, Head, Tabs, Toggle } from '../components/ui'
import { byId, GYMS, ME, MEMBERS } from '../data'
import { go } from '../lib'
import { useStore, type State } from '../store'

export function Notifications() {
  const { s, set } = useStore()
  const [tab, setTab] = useState<'All' | 'Unread'>('All')
  const list = s.notifs.filter((n) => tab === 'All' || !n.read)
  const read = (id?: string) => set((c) => ({ notifs: c.notifs.map((n) => (!id || n.id === id ? { ...n, read: true } : n)) }))
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <Head title="Notifications"><Button sm variant="light" onClick={() => read()}>Mark all read</Button></Head>
      <Tabs label="Filter" items={['All', 'Unread'] as const} value={tab} onChange={setTab} />
      {list.length === 0 && <Card className="text-center"><Bell className="mx-auto" /><p className="mt-2 font-bold">You are all caught up.</p></Card>}
      {list.map((n) => (
        <a key={n.id} href={'#' + n.to} onClick={() => read(n.id)} className={`flex items-center gap-3 rounded-full border p-3 pr-5 ${n.read ? 'border-line bg-white' : 'border-transparent bg-lav'}`}>
          <Avatar id={n.by} size={46} ring /><p className="flex-1 leading-snug"><strong>{byId(n.by).name}</strong> {n.text}<span className="block text-xs opacity-70">{n.ago}</span></p>
          {!n.read && <span className="size-2.5 rounded-full bg-ink" aria-label="Unread" />}
        </a>
      ))}
    </div>
  )
}

const REPLIES = ['Sounds good. See you on the floor.', 'Nice work. Keep it going.', 'Yes, 6 pm works for me.', 'Send me a video of that set.']

export function Messages({ id }: { id?: string }) {
  const { s, set } = useStore()
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const open = id && id !== ME ? byId(id) : undefined
  const chat = open ? s.chats[open.id] ?? [] : []
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [chat.length, typing])
  const people = [...MEMBERS].filter((m) => m.id !== ME).sort((a, b) => Number(!!s.chats[b.id]) - Number(!!s.chats[a.id]))
  const send = () => {
    if (!open || !text.trim()) return
    const to = open.id
    const add = (msg: { me: boolean; text: string }) => set((c) => ({ chats: { ...c.chats, [to]: [...(c.chats[to] ?? []), msg] } }))
    add({ me: true, text: text.trim() }); setText(''); setTyping(true)
    setTimeout(() => { add({ me: false, text: REPLIES[chat.length % REPLIES.length] }); setTyping(false) }, 1400)
  }
  return (
    <div className="space-y-3">
      <Head title="Messages" sub="Demo chat: replies are simulated" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-[280px_minmax(0,1fr)]">
        <Card className={`!p-2 ${open ? 'max-md:hidden' : ''}`}>
          <ul className="max-h-[65vh] overflow-y-auto">{people.map((m) => (
            <li key={m.id}><a href={'#/messages/' + m.id} className={`flex items-center gap-3 rounded-full p-2 ${open?.id === m.id ? 'bg-ink text-white' : 'hover:bg-app'}`}><Avatar id={m.id} /><span className="min-w-0"><strong className="block">{m.name}</strong><span className="block truncate text-sm opacity-70">{s.chats[m.id]?.at(-1)?.text ?? 'Say hello'}</span></span></a></li>
          ))}</ul>
        </Card>
        {open ? (
          <Card className="flex h-[65vh] flex-col !p-3">
            <div className="flex items-center gap-3 border-b border-line pb-3"><button type="button" aria-label="Back to conversations" onClick={() => go('/messages')} className="grid size-11 place-items-center md:hidden"><ArrowLeft /></button><Avatar id={open.id} /><a href={'#/profile/' + open.id} className="font-extrabold">{open.name}</a></div>
            <div className="flex-1 space-y-2 overflow-y-auto py-3" aria-live="polite">
              {chat.map((c, i) => <p key={i} className={`w-fit max-w-[80%] rounded-3xl px-4 py-2 ${c.me ? 'ml-auto bg-ink text-white' : 'bg-lav'}`}>{c.text}</p>)}
              {typing && <p className="w-fit rounded-3xl bg-lav px-4 py-2">Typing…</p>}<div ref={end} />
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send() }}><input value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder={`Message ${open.name.split(' ')[0]}`} className={field} /><button type="submit" aria-label="Send" className="grid size-12 shrink-0 place-items-center rounded-full bg-ink text-white"><Send size={18} /></button></form>
          </Card>
        ) : <Card tone="sky" className="grid place-items-center text-center max-md:hidden"><p className="text-xl font-bold">Pick someone to message</p></Card>}
      </div>
    </div>
  )
}

export function SettingsPage() {
  const { s, set, toast, reset } = useStore()
  const [form, setForm] = useState(s.profile)
  useEffect(() => setForm(s.profile), [s.profile])
  const opt = (k: keyof State['settings'], v: boolean) => set((c) => ({ settings: { ...c.settings, [k]: v } }))
  const F = (k: 'name' | 'bio' | 'goal', label: string) => <label className="block text-sm font-bold">{label}<input required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={field + ' mt-1 text-base'} /></label>
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Head title="Settings" />
      <Card>
        <H2>Profile</H2>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); set(() => ({ profile: form })); toast('Profile saved') }}>
          {F('name', 'Name')}{F('bio', 'Bio')}{F('goal', 'Current goal')}
          <label className="block text-sm font-bold">Home gym<select value={form.gym} onChange={(e) => setForm({ ...form, gym: e.target.value })} className={field + ' mt-1 text-base'}>{GYMS.map((g) => <option key={g}>{g}</option>)}</select></label>
          <Button type="submit">Save profile</Button>
        </form>
      </Card>
      <Card><H2>Units</H2><Tabs label="Weight unit" items={['kg', 'lb'] as const} value={s.settings.units} onChange={(units) => set((c) => ({ settings: { ...c.settings, units } }))} /></Card>
      <Card>
        <H2>Privacy and alerts</H2>
        <Toggle label="Public profile" hint="Members outside your gym can find you" on={s.settings.publicProfile} onChange={(v) => opt('publicProfile', v)} />
        <Toggle label="Show me on leaderboards" on={s.settings.leaderboard} onChange={(v) => opt('leaderboard', v)} />
        <Toggle label="Push notifications" on={s.settings.push} onChange={(v) => opt('push', v)} />
        <Toggle label="Weekly email summary" on={s.settings.email} onChange={(v) => opt('email', v)} />
      </Card>
      <div className="flex flex-wrap gap-3"><Button variant="light" onClick={reset}>Reset demo data</Button><Button variant="soft" onClick={() => go('/login')}>Log out</Button></div>
    </div>
  )
}
