import { Check, Inbox, Mail, MessageCircle, Phone, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { request, usePages, useWrite } from '../api'
import { ago, formatPhone } from '../lib'
import { Button, Card, Empty, ErrorBox, Head, LoadMore, Modal, Skeleton, Tabs, Tag, TextArea } from '../ui'
import { DEMO } from './shared'
import type { DemoRequest } from './types'

const TABS = [['NEW', 'New'], ['CONTACTED', 'Contacted'], ['CLOSED', 'Closed'], ['', 'All']] as const
type Tab = (typeof TABS)[number][0]
const TONE = { NEW: 'lemon', CONTACTED: 'mint', CLOSED: 'white' } as const

// "Book a demo" requests from the website. Call or WhatsApp them, then mark them contacted or closed.
export default function Demos() {
  const [tab, setTab] = useState<Tab>('NEW')
  const list = usePages<DemoRequest>(['admin', 'demos'], '/admin/demo-requests', { status: tab || undefined })
  const [noteFor, setNoteFor] = useState<DemoRequest | null>(null)
  const [note, setNote] = useState('')
  const update = useWrite({
    run: ({ id, ...body }: { id: string; status?: DemoRequest['status']; note?: string }) => request(`/admin/demo-requests/${id}`, { method: 'PATCH', body }),
    refresh: [['admin']],
    done: (_r, v) => (v.status ? `Marked ${DEMO[v.status].toLowerCase()}.` : 'Note saved.'),
    onDone: () => setNoteFor(null),
  })
  const wa = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`

  return (
    <div>
      <Head title="Demo requests" sub="Gyms that asked for a demo on www.calfit.co.in. You also get an email for each one." />
      <div className="mb-4"><Tabs label="Status" items={TABS} value={tab} onChange={setTab} /></div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={3} height={150} /> : list.items.length === 0 ? (
        <Empty icon={Inbox} tone="lemon" title={tab === 'NEW' ? 'No new requests' : 'Nothing here'} text="When someone fills the demo form on the website, it shows up here." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {list.items.map((r) => (
            <Card key={r.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-extrabold">{r.gymName}</p>
                  <p className="text-mute">{r.name}{r.city ? ` · ${r.city}` : ''}{r.members ? ` · ${r.members} members` : ''}</p>
                </div>
                <Tag tone={TONE[r.status]}>{DEMO[r.status]}</Tag>
              </div>
              {r.message && <p className="whitespace-pre-wrap rounded-2xl bg-app p-3 text-sm">{r.message}</p>}
              <div className="flex flex-wrap gap-2 text-sm">
                <a href={`tel:${r.phone}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 font-bold hover:border-ink"><Phone size={15} />{formatPhone(r.phone)}</a>
                <a href={wa(r.phone)} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 font-bold hover:border-ink"><MessageCircle size={15} />WhatsApp</a>
                {r.email && <a href={`mailto:${r.email}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 font-bold hover:border-ink"><Mail size={15} />{r.email}</a>}
              </div>
              {r.adminNote && <p className="text-sm"><span className="font-bold">Note:</span> {r.adminNote}</p>}
              <p className="text-xs text-mute">Asked {ago(r.createdAt)}{r.source ? ` · from ${r.source}` : ''}{r.contactedAt ? ` · contacted ${ago(r.contactedAt)}` : ''}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                {r.status === 'NEW' && <Button sm icon={Check} busy={update.isPending && update.variables?.id === r.id} onClick={() => update.mutate({ id: r.id, status: 'CONTACTED' })}>Mark contacted</Button>}
                {r.status !== 'CLOSED' && <Button sm variant="light" icon={X} onClick={() => update.mutate({ id: r.id, status: 'CLOSED' })}>Close</Button>}
                {r.status === 'CLOSED' && <Button sm variant="light" icon={RotateCcw} onClick={() => update.mutate({ id: r.id, status: 'NEW' })}>Reopen</Button>}
                <Button sm variant="ghost" onClick={() => { setNote(r.adminNote ?? ''); setNoteFor(r) }}>{r.adminNote ? 'Edit note' : 'Add note'}</Button>
              </div>
            </Card>
          ))}
          <div className="lg:col-span-2"><LoadMore list={list} /></div>
        </div>
      )}
      <Modal open={noteFor !== null} onClose={() => setNoteFor(null)} title={`Note on ${noteFor?.gymName ?? ''}`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (noteFor) update.mutate({ id: noteFor.id, note: note.trim() }) }}>
          <TextArea label="Note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} hint="Only admins see this. For example: called, demo on Monday 5 pm." />
          <div className="flex justify-end gap-2"><Button variant="light" onClick={() => setNoteFor(null)}>Cancel</Button><Button type="submit" busy={update.isPending}>Save note</Button></div>
        </form>
      </Modal>
    </div>
  )
}
