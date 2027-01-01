import { Flag, MessageSquare, Trash2, UserX, X } from 'lucide-react'
import { useState } from 'react'
import { request, usePages, useWrite } from '../api'
import { ago } from '../lib'
import { Button, Card, Confirm, Empty, ErrorBox, Head, Input, LoadMore, Skeleton, Tabs, Tag } from '../ui'
import type { Person, Report, ReportComment, ReportPost } from './types'

const TABS = [['OPEN', 'Open'], ['ACTIONED', 'Action taken'], ['DISMISSED', 'Dismissed']] as const
type Tab = (typeof TABS)[number][0]
type Action = 'DISMISS' | 'REMOVE_POST' | 'REMOVE_COMMENT' | 'SUSPEND_USER'
const REASON: Record<string, string> = { SPAM: 'Spam', INAPPROPRIATE: 'Inappropriate', HARASSMENT: 'Harassment', FAKE_ACCOUNT: 'Fake account', OTHER: 'Other' }
const ACTION_TEXT: Record<Action, [title: string, text: string, button: string]> = {
  DISMISS: ['Dismiss this report?', 'Nothing changes for the person who was reported.', 'Dismiss'],
  REMOVE_POST: ['Remove this post?', 'The post disappears from CALFIT and its photos are deleted.', 'Remove post'],
  REMOVE_COMMENT: ['Remove this comment?', 'The comment disappears from the post.', 'Remove comment'],
  SUSPEND_USER: ['Suspend this person?', 'They cannot use CALFIT until reactivated. A reported post or comment is removed too.', 'Suspend'],
}

function Target({ r }: { r: Report }) {
  const t = r.target
  if (!t) return <p className="text-mute">The reported {r.targetType.toLowerCase()} no longer exists.</p>
  if (r.targetType === 'POST') {
    const p = t as ReportPost
    return (
    <div className="rounded-2xl bg-app p-3">
      <p className="text-xs font-bold text-mute">Post by {p.author.name ?? p.author.username} · {ago(p.createdAt)}{p.status !== 'ACTIVE' ? ` · ${p.status.toLowerCase()}` : ''}</p>
      {p.caption && <p className="mt-1 whitespace-pre-wrap">{p.caption}</p>}
      {p.media.length > 0 && <div className="mt-2 flex gap-2 overflow-x-auto">{p.media.map((m) => <img key={m.url} src={m.url} alt="" className="h-28 rounded-xl object-cover" />)}</div>}
    </div>
    )
  }
  if (r.targetType === 'COMMENT') {
    const c = t as ReportComment
    return (
    <div className="rounded-2xl bg-app p-3">
      <p className="text-xs font-bold text-mute">Comment by {c.author.name ?? c.author.username} · {ago(c.createdAt)}</p>
      <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
    </div>
    )
  }
  const u = t as Person
  return (
    <a href={`#/admin/users/${u.id}`} className="block rounded-2xl bg-app p-3 hover:bg-line/40">
      <p className="text-xs font-bold text-mute">Profile</p>
      <p className="font-bold">{u.name ?? 'No name'} {u.username ? `@${u.username}` : ''}</p>
      {u.bio && <p className="text-sm text-mute">{u.bio}</p>}
    </a>
  )
}

export default function Reports() {
  const [tab, setTab] = useState<Tab>('OPEN')
  const list = usePages<Report>(['admin', 'reports'], '/admin/reports', { status: tab })
  const [pick, setPick] = useState<{ r: Report; action: Action } | null>(null)
  const [note, setNote] = useState('')
  const answer = useWrite({
    run: () => request(`/admin/reports/${pick!.r.id}`, { method: 'PATCH', body: { action: pick!.action, ...(note.trim().length >= 3 ? { note: note.trim() } : {}) } }),
    refresh: [['admin']],
    done: 'Report answered.',
    onDone: () => { setPick(null); setNote('') },
  })
  const open = (r: Report, action: Action) => { setNote(''); setPick({ r, action }) }

  return (
    <div>
      <Head title="Reports" sub="What people reported in the app. The oldest open report is first." />
      <div className="mb-4"><Tabs label="Report status" items={TABS} value={tab} onChange={setTab} /></div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={3} height={140} /> : list.items.length === 0 ? (
        <Empty icon={Flag} tone="mint" title={tab === 'OPEN' ? 'No open reports' : 'Nothing here yet'} text={tab === 'OPEN' ? 'When someone reports a post, comment or person, it shows up here.' : undefined} />
      ) : (
        <div className="space-y-3">
          {list.items.map((r) => (
            <Card key={r.id} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Tag tone="danger">{REASON[r.reason] ?? r.reason}</Tag>
                <Tag>{r.targetType === 'USER' ? 'Person' : r.targetType === 'POST' ? 'Post' : r.targetType === 'COMMENT' ? 'Comment' : 'Chat message'}</Tag>
                <span className="text-sm text-mute">Reported by {r.reporter.name ?? r.reporter.username} · {ago(r.createdAt)}</span>
              </div>
              {r.details && <p className="flex gap-2 text-sm"><MessageSquare size={16} className="mt-0.5 shrink-0 text-mute" />“{r.details}”</p>}
              <Target r={r} />
              {tab === 'OPEN' ? (
                <div className="flex flex-wrap gap-2">
                  {r.targetType === 'POST' && <Button sm variant="danger" icon={Trash2} onClick={() => open(r, 'REMOVE_POST')}>Remove post</Button>}
                  {r.targetType === 'COMMENT' && <Button sm variant="danger" icon={Trash2} onClick={() => open(r, 'REMOVE_COMMENT')}>Remove comment</Button>}
                  {r.targetType !== 'MESSAGE' && <Button sm variant="light" icon={UserX} onClick={() => open(r, 'SUSPEND_USER')}>Suspend person</Button>}
                  <Button sm variant="ghost" icon={X} onClick={() => open(r, 'DISMISS')}>Dismiss</Button>
                </div>
              ) : r.actionTaken && <p className="text-sm text-mute">{r.actionTaken}{r.reviewedAt ? ` · ${ago(r.reviewedAt)}` : ''}</p>}
            </Card>
          ))}
          <LoadMore list={list} />
        </div>
      )}
      {pick && (
        <Confirm open onClose={() => setPick(null)} title={ACTION_TEXT[pick.action][0]} action={ACTION_TEXT[pick.action][2]} danger={pick.action !== 'DISMISS'} busy={answer.isPending} onConfirm={() => answer.mutate()}
          text={<div className="space-y-3"><p>{ACTION_TEXT[pick.action][1]} Other open reports about the same thing are closed too.</p><Input label="Note (optional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} hint="Kept with the report. At least 3 characters." /></div>} />
      )}
    </div>
  )
}
