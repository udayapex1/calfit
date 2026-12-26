import { useQuery } from '@tanstack/react-query'
import { MessagesSquare, Send, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CommunityMessage, CommunityPage } from '@shared/types.ts'
import { gymPath, request, useWrite } from '../api'
import { gymKey, useGymId } from '../gym'
import { fullDate } from '../lib'
import { Avatar, Button, Card, Confirm, Empty, ErrorBox, H2, Head, IconButton, Loaded, Skeleton, Stat, Tag, Toggle } from '../ui'

type Messages = { items: CommunityMessage[]; hasMore: boolean }
const ROLE = { OWNER: 'Owner', TRAINER: 'Trainer' } as const

export default function Community() {
  const gymId = useGymId()
  const key = [...gymKey(gymId), 'community']
  const page = useQuery({ queryKey: key, queryFn: ({ signal }) => request<CommunityPage>(gymPath(gymId, '/community'), { signal }), enabled: !!gymId })
  const setChat = useWrite<boolean, { allowed: boolean }>({
    run: (allowed) => request(gymPath(gymId, '/community/chat'), { method: 'PUT', body: { allowed } }),
    refresh: [key, [...key, 'messages']],
    done: (r) => (r.allowed ? 'Members can write again' : 'Only you and trainers can write now'),
  })
  return (
    <>
      <Head title="Gym chat" sub="One chat for everyone at your gym. Members find it in the Community tab of the app. It sends no notifications." />
      <Loaded query={page} rows={2} height={96}>{(p) => (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          <div className="min-w-0"><Chat /></div>
          <div className="order-first space-y-4 xl:order-none">
            <Card>
              <H2>Who can write</H2>
              <Toggle on={p.chat.allowed} disabled={setChat.isPending} onChange={(v) => setChat.mutate(v)}
                label="Members can write" hint={p.chat.allowed ? 'Everyone at the gym can post.' : 'Only you and your trainers can post. Members can still read.'} />
              <p className="mt-2 text-sm text-mute">The chat shows a short line when you change this.</p>
            </Card>
            <div className="grid grid-cols-2 gap-3">
              <Stat tone="lav" value={p.memberCount} label={p.memberCount === 1 ? 'person in it' : 'people in it'} />
              <Stat tone="mint" value={p.activeChallenges} label={p.activeChallenges === 1 ? 'group challenge' : 'group challenges'} />
            </div>
            <Card tone="sky">
              <p className="font-bold">Keeping it friendly</p>
              <p className="mt-1 text-sm">You and your trainers can remove any message. A message that a few members report hides by itself, and CALFIT sees every report.</p>
            </Card>
          </div>
        </div>
      )}</Loaded>
    </>
  )
}

function Chat() {
  const gymId = useGymId()
  const key = [...gymKey(gymId), 'community', 'messages']
  const path = gymPath(gymId, '/community/messages')
  const latest = useQuery({ queryKey: key, queryFn: ({ signal }) => request<Messages>(path, { signal }), enabled: !!gymId, refetchInterval: 15_000 })
  // Earlier pages, loaded on request; the newest page keeps refreshing on its own.
  const [older, setOlder] = useState<Messages>({ items: [], hasMore: true })
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [text, setText] = useState('')
  const [removing, setRemoving] = useState<CommunityMessage | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { setOlder({ items: [], hasMore: true }) }, [gymId])

  const newest = latest.data?.items ?? []
  const all = [...older.items, ...newest.filter((m) => !older.items.some((o) => o.messageId === m.messageId))]
  const hasMore = older.items.length ? older.hasMore : !!latest.data?.hasMore
  const lastId = newest.at(-1)?.messageId

  useEffect(() => {
    if (!lastId) return
    end.current?.scrollIntoView({ block: 'nearest' })
    void request(gymPath(gymId, '/community/read'), { method: 'POST' }).catch(() => undefined)
  }, [lastId, gymId])

  const send = useWrite<string, CommunityMessage>({ run: (t) => request(path, { method: 'POST', body: { text: t } }), refresh: [key], onDone: () => setText('') })
  const remove = useWrite<string, void>({
    run: (id) => request(gymPath(gymId, `/community/messages/${id}`), { method: 'DELETE' }),
    refresh: [key], done: 'Message removed',
    onDone: (_, id) => { setOlder((o) => ({ ...o, items: o.items.filter((m) => m.messageId !== id) })); setRemoving(null) },
  })

  async function loadOlder() {
    const first = all[0]
    if (!first) return
    setLoadingOlder(true)
    try {
      const r = await request<Messages>(path, { query: { before: first.createdAt } })
      setOlder((o) => ({ items: [...r.items, ...o.items], hasMore: r.hasMore }))
    } finally { setLoadingOlder(false) }
  }

  return (
    <Card className="flex flex-col xl:min-h-[520px]">
      <H2>Messages</H2>
      {latest.error ? <ErrorBox error={latest.error} onRetry={latest.refetch} /> : latest.isPending ? <Skeleton rows={4} height={56} /> : (
        <div className="-mx-2 max-h-[60vh] flex-1 overflow-y-auto px-2">
          {hasMore && <div className="mb-3 flex justify-center"><Button variant="light" sm busy={loadingOlder} onClick={() => void loadOlder()}>Load earlier</Button></div>}
          {all.length === 0
            ? <Empty icon={MessagesSquare} title="No messages yet" text="Say hello to your members. They see it in the Community tab." />
            : <ul className="space-y-3">{all.map((m) => <Row key={m.messageId} m={m} onRemove={() => setRemoving(m)} />)}</ul>}
          <div ref={end} />
        </div>
      )}
      <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) send.mutate(t) }}>
        <label className="sr-only" htmlFor="say">Message</label>
        <textarea id="say" rows={1} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write to the gym"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }}
          className="min-h-12 flex-1 resize-none rounded-2xl border border-line bg-white px-4 py-3 outline-none focus:border-ink" />
        <Button type="submit" icon={Send} busy={send.isPending} disabled={!text.trim()}>Send</Button>
      </form>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title="Remove this message?" danger action="Remove" busy={remove.isPending}
        text={<>It goes from the chat for everyone.{removing?.body && <span className="mt-2 block rounded-2xl bg-white p-3 text-ink">{removing.body}</span>}</>}
        onConfirm={() => removing && remove.mutate(removing.messageId)} />
    </Card>
  )
}

function Row({ m, onRemove }: { m: CommunityMessage; onRemove: () => void }) {
  if (!m.sender) return <li className="text-center text-sm text-mute">{m.body} · {fullDate(m.createdAt)}</li>
  const role = m.role === 'OWNER' || m.role === 'TRAINER' ? ROLE[m.role] : null
  return (
    <li className="group flex items-start gap-3">
      <Avatar name={m.sender.name} url={m.sender.avatarUrl} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-bold">{m.isMine ? 'You' : (m.sender.name ?? m.sender.username ?? 'Member')}</span>
          {role && <Tag tone="lemon">{role}</Tag>}
          <span className="text-mute">{fullDate(m.createdAt)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-line break-words">{m.body}</p>
      </div>
      <IconButton icon={Trash2} label="Remove message" onClick={onRemove} className="opacity-60 group-hover:opacity-100" />
    </li>
  )
}
