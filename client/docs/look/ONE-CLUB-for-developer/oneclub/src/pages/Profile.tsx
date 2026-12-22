import { Check, MessageCircle, Settings, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Avatar, Shape } from '../components/art'
import { PostCard } from '../components/post'
import { Button, Card, H2, Modal, TONE } from '../components/ui'
import { BADGES, byId, ME, MEMBERS } from '../data'
import { go, num, useUnits } from '../lib'
import { useActions, useStore } from '../store'

export default function Profile({ id }: { id: string }) {
  const { s } = useStore()
  const act = useActions()
  const u = useUnits()
  const [list, setList] = useState<'Followers' | 'Following' | null>(null)
  const m = byId(id)
  const mine = m.id === ME
  const name = mine ? s.profile.name : m.name
  const followed = s.following.includes(m.id)
  const followers = mine ? s.stats.followers : m.followers + (followed ? 1 : 0)
  const following = mine ? s.following.length : m.following
  const people = !list ? [] : mine && list === 'Following' ? s.following.map(byId) : MEMBERS.filter((x) => x.id !== m.id)
  const total = list === 'Followers' ? followers : following
  const posts = s.posts.filter((p) => p.by === m.id)
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Card tone="lav" className="relative overflow-hidden !p-6">
        <Shape kind="ring" color="orange" size={130} className="absolute -right-6 -top-8" rotate={20} /><Shape kind="block" color="mauve" size={74} className="absolute right-24 top-14 max-sm:hidden" /><Shape kind="ring" color="yellow" size={60} className="absolute right-6 top-28 max-sm:hidden" />
        <Avatar id={m.id} size={96} ring />
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{name}</h1>
        <p className="font-semibold">@{m.handle} · {mine ? s.profile.gym : m.gym}{m.role === 'trainer' && ' · Trainer'}</p>
        <p className="mt-2 max-w-md">{mine ? s.profile.bio : m.bio}</p>
        {mine && <p className="mt-1 text-sm font-bold">Goal: {s.profile.goal}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button sm variant="light" onClick={() => setList('Followers')}>{num(followers)} followers</Button>
          <Button sm variant="light" onClick={() => setList('Following')}>{num(following)} following</Button>
          {mine ? <Button sm onClick={() => go('/settings')}><Settings size={15} />Edit profile</Button> : <>
            <Button sm onClick={() => act.follow(m.id, m.name)}>{followed ? <><Check size={15} />Following</> : <><UserPlus size={15} />Follow</>}</Button>
            <Button sm onClick={() => go('/messages/' + m.id)}><MessageCircle size={15} />Message</Button></>}
        </div>
      </Card>
      <div className="grid grid-cols-3 gap-3">
        <Card tone="lemon" className="!p-4"><p className="text-2xl font-extrabold">{mine ? s.stats.streak : m.streak}</p><p className="text-sm">Day streak</p></Card>
        <Card tone="sky" className="!p-4"><p className="text-2xl font-extrabold">{mine ? s.stats.month : m.workouts}</p><p className="text-sm">Workouts this month</p></Card>
        <Card tone="sun" className="!p-4"><p className="text-2xl font-extrabold">{mine ? s.stats.consistency : m.week[0]}%</p><p className="text-sm">Consistency</p></Card>
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0 space-y-3">
          <H2>Posts</H2>
          {posts.length === 0 && <Card><p className="text-mute">{mine ? 'Nothing posted yet. Share a workout from the feed.' : `${m.name.split(' ')[0]} has not posted yet.`}</p>{mine && <Button className="mt-3" onClick={() => go('/feed')}>Write a post</Button>}</Card>}
          {posts.map((p) => <PostCard key={p.id} p={p} />)}
        </section>
        {mine && (
          <aside className="space-y-4">
            <Card><H2>Badges</H2><div className="space-y-2">{BADGES.map((b) => (
              <div key={b.id} className={`flex items-center justify-between gap-2 rounded-2xl p-3 ${TONE[b.tone]}`}><span><strong className="block">{b.title}</strong><span className="text-xs">{b.note}</span></span><Button sm variant="light" onClick={() => act.post({ caption: `Unlocked: ${b.title}.`, badge: b.title })}>Share</Button></div>
            ))}</div></Card>
            <Card><H2>Personal records</H2><dl>{['Bench Press', 'Back Squat', 'Deadlift', 'Shoulder Press'].map((k) => <div key={k} className="flex justify-between border-t border-line py-2 first:border-0"><dt>{k}</dt><dd className="font-extrabold">{u.w(s.prs[k])}</dd></div>)}</dl></Card>
          </aside>
        )}
      </div>
      <Modal open={!!list} onClose={() => setList(null)} title={list ?? ''}>
        <ul className="space-y-2">{people.map((x) => <li key={x.id}><a href={'#/profile/' + x.id} onClick={() => setList(null)} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-white"><Avatar id={x.id} /><strong>{x.id === ME ? s.profile.name : x.name}</strong></a></li>)}</ul>
        {list && total > people.length && <p className="mt-3 text-center text-sm text-mute">and {num(total - people.length)} more in the full app</p>}
      </Modal>
    </div>
  )
}
