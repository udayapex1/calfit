import { Dumbbell, ImagePlus, MapPin, Shapes, X } from 'lucide-react'
import { useState } from 'react'
import { Avatar, PostArt } from '../components/art'
import { PostCard } from '../components/post'
import { Button, Card, H2, Head, Tabs } from '../components/ui'
import { byId, ME, MEMBERS } from '../data'
import { useUnits } from '../lib'
import { useActions, useStore } from '../store'

// downscale uploads so they fit in local storage
const readPhoto = (file: File) => new Promise<string>((done, fail) => {
  const img = new Image()
  const url = URL.createObjectURL(file)
  img.onload = () => {
    const k = Math.min(1, 900 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = img.width * k; c.height = img.height * k
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    URL.revokeObjectURL(url)
    done(c.toDataURL('image/jpeg', 0.8))
  }
  img.onerror = fail
  img.src = url
})

export default function Feed() {
  const { s, toast } = useStore()
  const act = useActions()
  const u = useUnits()
  const [tab, setTab] = useState<'For you' | 'Following'>('For you')
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState('')
  const [art, setArt] = useState<number>()
  const [withLog, setWithLog] = useState(false)
  const log = s.history[0]
  const posts = tab === 'For you' ? s.posts : s.posts.filter((p) => p.by === ME || s.following.includes(p.by))
  const publish = () => {
    act.post({ caption: text.trim() || 'Session done.', photo: photo || undefined, art, workout: withLog ? { title: log.title, mins: log.mins, volume: log.volume, sets: log.sets, prs: log.prs } : undefined })
    setText(''); setPhoto(''); setArt(undefined); setWithLog(false)
  }
  const chip = 'flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-bold'
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,620px)_minmax(260px,1fr)]">
      <div className="min-w-0 space-y-4">
        <Head title="Community" sub="What your club is doing"><Tabs label="Feed filter" items={['For you', 'Following'] as const} value={tab} onChange={setTab} /></Head>
        <Card tone="lav">
          <div className="flex gap-3"><Avatar id={ME} size={44} ring />
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label="Write a post" placeholder="How did training go?" className="w-full min-w-0 resize-none rounded-3xl bg-white p-3 outline-none focus:ring-2 focus:ring-ink" />
          </div>
          {(photo || art !== undefined) && (
            <div className="relative mt-3">{photo ? <img src={photo} alt="Upload preview" className="max-h-56 w-full rounded-3xl object-cover" /> : <PostArt n={art!} />}
              <button type="button" aria-label="Remove image" onClick={() => { setPhoto(''); setArt(undefined) }} className="absolute right-2 top-2 grid size-10 place-items-center rounded-full bg-white"><X size={18} /></button></div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={chip + ' border-transparent bg-white/60'}><ImagePlus size={16} />Photo
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const input = e.target; const f = input.files?.[0]; if (f) { try { setPhoto(await readPhoto(f)); setArt(undefined) } catch { toast('That image could not be read') } } input.value = '' }} /></label>
            <button type="button" className={chip + ' border-transparent bg-white/60'} onClick={() => { setArt(((art ?? -1) + 1) % 4); setPhoto('') }}><Shapes size={16} />Artwork</button>
            <button type="button" aria-pressed={withLog} className={`${chip} ${withLog ? 'border-ink bg-ink text-white' : 'border-transparent bg-white/60'}`} onClick={() => setWithLog(!withLog)}><Dumbbell size={16} />{log.title} · {u.w(log.volume)}</button>
            <Button sm className="ml-auto" disabled={!text.trim() && !photo && art === undefined && !withLog} onClick={publish}>Post</Button>
          </div>
        </Card>
        {posts.map((p) => <PostCard key={p.id} p={p} />)}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card tone="sun">
          <H2>At {s.profile.gym}</H2>
          <ul className="space-y-2">
            {['maya', 'priya', 'diego'].map((id) => <li key={id} className="flex items-center gap-3"><Avatar id={id} size={36} ring /><a href={'#/profile/' + id} className="flex-1 font-bold">{byId(id).name}</a><span className="text-sm">checked in</span></li>)}
          </ul>
          <Button className="mt-4 w-full" onClick={() => act.checkIn(s.profile.gym)}><MapPin size={16} />{s.checkedIn ? 'You are checked in' : 'Check in'}</Button>
        </Card>
        <Card>
          <H2>People to follow</H2>
          <ul className="space-y-3">
            {MEMBERS.filter((m) => m.id !== ME && !s.following.includes(m.id)).slice(0, 4).map((m) => (
              <li key={m.id} className="flex items-center gap-3"><a href={'#/profile/' + m.id} className="flex min-w-0 flex-1 items-center gap-3"><Avatar id={m.id} /><span className="min-w-0"><strong className="block truncate">{m.name}</strong><span className="block truncate text-sm text-mute">{m.gym}</span></span></a><Button sm variant="soft" onClick={() => act.follow(m.id, m.name)}>Follow</Button></li>
            ))}
          </ul>
        </Card>
      </aside>
    </div>
  )
}
