import { Megaphone, Pin, PinOff, Send, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Broadcast } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { fullDate, plural, useRoute } from '../lib'
import { Button, Card, Confirm, Empty, ErrorBox, Head, IconButton, Input, LoadMore, Modal, Select, Skeleton, Tabs, Tag, TextArea, Toggle } from '../ui'

export default function Notices() {
  const gymId = useGymId()
  const { params } = useRoute()
  const { writable } = useWritable()
  const [show, setShow] = useState<'all' | 'pinned'>('all')
  const [writing, setWriting] = useState(params.get('new') === '1')
  const [deleting, setDeleting] = useState<Broadcast | null>(null)
  const key = [...gymKey(gymId), 'broadcasts']
  const list = usePages<Broadcast>(key, gymPath(gymId, '/broadcasts'), show === 'pinned' ? { pinned: 'true' } : {})
  const unpin = useWrite<string, Broadcast>({ run: (id) => request(gymPath(gymId, `/broadcasts/${id}/unpin`), { method: 'POST' }), refresh: [key], done: 'Unpinned' })
  const remove = useWrite<string, void>({ run: (id) => request(gymPath(gymId, `/broadcasts/${id}`), { method: 'DELETE' }), refresh: [key], done: 'Notice deleted', onDone: () => setDeleting(null) })
  return (
    <>
      <Head title="Notices" sub="Messages to every member. They get a notification and see it on the noticeboard in the app. Up to 10 a day.">
        <Button icon={Send} disabled={!writable} onClick={() => setWriting(true)}>New notice</Button>
      </Head>
      <div className="mb-4"><Tabs label="Show" items={[['all', 'All'], ['pinned', 'Pinned']] as const} value={show} onChange={setShow} /></div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={3} height={96} /> : list.items.length === 0
        ? <Empty icon={Megaphone} title="No notices yet" text="Tell members about holidays, new timings or offers." />
        : <ul className="space-y-3">{list.items.map((b) => (
            <Card key={b.broadcastId} tone={b.isPinned ? 'lemon' : 'white'}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-extrabold">{b.title}</h3>{b.isPinned && <Tag tone="white"><Pin size={12} />Pinned{b.pinnedUntil && ` until ${fullDate(b.pinnedUntil)}`}</Tag>}</div>
                  <p className="mt-1 whitespace-pre-line">{b.body}</p>
                  <p className="mt-2 text-sm text-mute">{fullDate(b.sentAt)} · {b.createdBy.name ?? 'You'} · sent to {plural(b.recipientsCount, 'member')}</p>
                </div>
                {writable && b.isPinned && <IconButton icon={PinOff} label="Unpin" onClick={() => unpin.mutate(b.broadcastId)} />}
                {writable && <IconButton icon={Trash2} label="Delete" onClick={() => setDeleting(b)} />}
              </div>
            </Card>
          ))}</ul>}
      <LoadMore list={list} />
      <Compose open={writing} onClose={() => setWriting(false)} />
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} title="Delete this notice?" danger action="Delete" busy={remove.isPending} text="It goes from the noticeboard. Notifications already sent stay on phones." onConfirm={() => deleting && remove.mutate(deleting.broadcastId)} />
    </>
  )
}

function Compose({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gymId = useGymId()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pin, setPin] = useState(false)
  const [pinDays, setPinDays] = useState('7')
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setTitle(''); setBody(''); setPin(false); setPinDays('7'); setErrors({}) } }, [open])
  const send = useWrite<{ title: string; body: string; pin?: boolean; pinDays?: number }, Broadcast>({
    run: (b) => request(gymPath(gymId, '/broadcasts'), { method: 'POST', body: b }),
    refresh: [[...gymKey(gymId), 'broadcasts']], done: (b) => `Sent to ${plural(b.recipientsCount, 'member')}`, onDone: onClose,
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  return (
    <Modal open={open} onClose={onClose} title="New notice">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault()
        const err: Record<string, string> = {}
        if (title.trim().length < 3) err.title = 'Write a short title.'
        if (!body.trim()) err.body = 'Write the message.'
        setErrors(err)
        if (!Object.keys(err).length) send.mutate({ title: title.trim(), body: body.trim(), ...(pin ? { pin: true, pinDays: Number(pinDays) } : {}) })
      }}>
        <Input label="Title" required autoFocus maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="Closed on Sunday" />
        <TextArea label="Message" required rows={5} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} error={errors.body} />
        <Toggle on={pin} onChange={setPin} label="Pin to the top" hint="Pinned notices stay first on the noticeboard. Up to 3 at a time." />
        {pin && <Select label="Pin for" value={pinDays} onChange={(e) => setPinDays(e.target.value)} error={errors.pinDays}>{[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{plural(d, 'day')}</option>)}</Select>}
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" icon={Send} busy={send.isPending}>Send to all members</Button></div>
      </form>
    </Modal>
  )
}
