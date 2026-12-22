import { motion } from 'framer-motion'
import { Heart, MessageCircle, Send, Share2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { byId, ME, type Post } from '../data'
import { num, useUnits } from '../lib'
import { useActions, useStore } from '../store'
import { Avatar, PostArt } from './art'
import { Button, Card, field, Tag } from './ui'

export function PostCard({ p }: { p: Post }) {
  const u = byId(p.by)
  const { s, toast } = useStore()
  const act = useActions()
  const { w } = useUnits()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const name = p.by === ME ? s.profile.name : u.name
  const share = async () => {
    try { await navigator.clipboard.writeText(`${name} on ONE CLUB: ${p.caption}`); toast('Post copied to clipboard') }
    catch { toast('Sharing is simulated in this demo') }
  }
  return (
    <Card className="!p-4">
      <article className="space-y-3">
        <header className="flex items-center gap-3">
          <a href={'#/profile/' + p.by} className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar id={p.by} size={44} />
            <span className="min-w-0"><span className="block truncate font-extrabold">{name}</span><span className="block truncate text-sm text-mute">@{u.handle} · {p.by === ME ? s.profile.gym : u.gym} · {p.ago}</span></span>
          </a>
          {p.by !== ME && !s.following.includes(p.by) && <Button sm variant="soft" onClick={() => act.follow(p.by, u.name)}>Follow</Button>}
        </header>
        <p className="text-[17px] leading-snug">{p.caption}</p>
        {p.badge && <div className="flex items-center gap-3 rounded-3xl bg-lemon p-4 font-extrabold"><Trophy /> {p.badge}</div>}
        {p.photo ? <img src={p.photo} alt={`Progress photo shared by ${name}`} className="max-h-80 w-full rounded-3xl object-cover" /> : p.art !== undefined && <PostArt n={p.art} />}
        {p.workout && (
          <div className="rounded-3xl bg-app p-4">
            <div className="mb-2 flex items-center justify-between gap-2"><strong>{p.workout.title}</strong>{p.workout.prs > 0 && <Tag className="bg-lemon">{p.workout.prs} PR</Tag>}</div>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              {[['Time', `${p.workout.mins} min`], ['Volume', w(p.workout.volume)], ['Sets', num(p.workout.sets)]].map(([k, v]) => <div key={k}><dt className="text-mute">{k}</dt><dd className="font-extrabold">{v}</dd></div>)}
            </dl>
          </div>
        )}
        <footer className="flex items-center gap-1">
          <button type="button" aria-pressed={p.liked} aria-label={`Like, ${p.likes} likes`} onClick={() => act.like(p.id)} className={`flex min-h-11 items-center gap-2 rounded-full px-4 font-bold ${p.liked ? 'bg-rose' : 'hover:bg-app'}`}>
            <motion.span key={String(p.liked)} initial={{ scale: p.liked ? 1.5 : 1 }} animate={{ scale: 1 }}><Heart size={19} fill={p.liked ? 'currentColor' : 'none'} /></motion.span>{p.likes}
          </button>
          <button type="button" aria-expanded={open} aria-label={`Comments, ${p.comments.length}`} onClick={() => setOpen(!open)} className="flex min-h-11 items-center gap-2 rounded-full px-4 font-bold hover:bg-app"><MessageCircle size={19} />{p.comments.length}</button>
          <button type="button" aria-label="Share" onClick={share} className="ml-auto grid size-11 place-items-center rounded-full hover:bg-app"><Share2 size={18} /></button>
        </footer>
        {open && (
          <div className="space-y-2">
            {p.comments.map((c, i) => (
              <div key={i} className="flex gap-2 text-sm"><Avatar id={c.by} size={28} /><p className="rounded-2xl bg-app px-3 py-2"><strong>{c.by === ME ? s.profile.name : byId(c.by).name}</strong> {c.text}</p></div>
            ))}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { act.comment(p.id, text.trim()); setText('') } }}>
              <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Write a comment" placeholder="Write a comment" className={field} />
              <button type="submit" aria-label="Post comment" className="grid size-12 shrink-0 place-items-center rounded-full bg-ink text-white"><Send size={18} /></button>
            </form>
          </div>
        )}
      </article>
    </Card>
  )
}
