import { useQuery } from '@tanstack/react-query'
import { BellRing, MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { formatDay, fullDate, plural } from '../lib'
import { Button, Card, Confirm, Empty, ErrorBox, H2, Head, Loaded, LoadMore, Select, Skeleton, Table, Tabs, Tag, Td, Th, Toggle, Tr, type Tone } from '../ui'

interface Usage { month: string; limit: number; used: number; failed?: number; remaining: number }
interface Settings {
  whatsappEnabled: boolean; remindBeforeDays: number; remindOnDueDate: boolean; remindWhenOverdue: boolean; overdueRepeatEveryDays: number; maxOverdueReminders: number
  available: boolean; unavailableReason: string | null; usage: Usage
}
interface Preview { date: string; whatsappEnabled: boolean; available: boolean; queuedToday: boolean; wouldQueue: number; byType: Record<string, number>; skipped: Record<string, number>; usage: Usage }
interface HistoryItem { id: string; type: string; status: string; reminderDate: string | null; queuedAt: string; sentAt: string | null; failedAt: string | null; outcome: string | null; member: { id: string; name: string | null } | null; fee: { id: string; dueDate: string } | null }

const TYPE: Record<string, string> = { FEE_REMINDER_BEFORE: 'Before due date', FEE_REMINDER_DUE: 'On due date', FEE_REMINDER_OVERDUE: 'Overdue' }
const STATUS: Record<string, [string, Tone]> = { QUEUED: ['Waiting', 'sky'], SENDING: ['Sending', 'sky'], SENT: ['Sent', 'mint'], FAILED: ['Failed', 'danger'] }
const typeName = (t: string) => TYPE[t] ?? t.replace(/^FEE_REMINDER_/, '').toLowerCase()
const reasonName = (r: string) => r.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())

export default function Reminders() {
  const gymId = useGymId()
  const { writable } = useWritable()
  const k = [...gymKey(gymId), 'reminders']
  const settings = useQuery({ queryKey: [...k, 'settings'], queryFn: ({ signal }) => request<Settings>(gymPath(gymId, '/reminders/settings'), { signal }) })
  const preview = useQuery({ queryKey: [...k, 'preview'], queryFn: ({ signal }) => request<Preview>(gymPath(gymId, '/reminders/preview'), { signal }) })
  const [confirm, setConfirm] = useState(false)
  const turn = useWrite<boolean, Settings>({
    run: (on) => request(gymPath(gymId, `/reminders/${on ? 'enable' : 'disable'}`), { method: 'POST', body: on ? { confirm: true } : undefined }),
    refresh: [k], done: (_, on) => (on ? 'WhatsApp fee reminders are on' : 'WhatsApp fee reminders are off'), onDone: () => setConfirm(false),
  })
  return (
    <>
      <Head title="Fee reminders" sub="CALFIT can remind members on WhatsApp before and after a fee is due. Only members who allowed WhatsApp get them." />
      <Loaded query={settings} rows={2}>{(s) => (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Card tone={s.whatsappEnabled ? 'mint' : 'white'} className="flex flex-wrap items-center gap-4">
              <span className="grid size-12 place-items-center rounded-full bg-white"><MessageCircle size={22} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold">WhatsApp reminders are {s.whatsappEnabled ? 'on' : 'off'}</p>
                <p className="text-sm">{s.available ? `${s.usage.used} of ${s.usage.limit} messages used this month${s.usage.failed ? `, ${s.usage.failed} failed` : ''}.` : `Not available right now${s.unavailableReason ? `: ${reasonName(s.unavailableReason)}` : ''}.`}</p>
              </div>
              {s.whatsappEnabled
                ? <Button variant="light" busy={turn.isPending} disabled={!writable} onClick={() => turn.mutate(false)}>Turn off</Button>
                : <Button busy={turn.isPending} disabled={!writable || !s.available} onClick={() => setConfirm(true)}>Turn on</Button>}
            </Card>
            <Schedule s={s} />
          </div>
          <Loaded query={preview}>{(p) => (
            <Card tone="lav">
              <H2>Today, {formatDay(p.date)}</H2>
              <p className="text-3xl font-extrabold tabular">{p.wouldQueue}</p>
              <p className="mb-3">{p.queuedToday ? 'reminders were queued today' : p.whatsappEnabled ? 'reminders will go out today' : 'reminders would go out today if turned on'}</p>
              <ul className="space-y-1 text-sm">{Object.entries(p.byType).map(([t, n]) => <li key={t} className="flex justify-between"><span>{typeName(t)}</span><b className="tabular">{n}</b></li>)}</ul>
              {Object.keys(p.skipped).length > 0 && <>
                <p className="mt-4 text-sm font-bold">Skipped</p>
                <ul className="space-y-1 text-sm">{Object.entries(p.skipped).map(([r, n]) => <li key={r} className="flex justify-between"><span>{reasonName(r)}</span><b className="tabular">{n}</b></li>)}</ul>
              </>}
              <p className="mt-4 text-xs">{p.usage.remaining} messages left in {p.usage.month}.</p>
            </Card>
          )}</Loaded>
        </div>
      )}</Loaded>
      <History />
      <Confirm open={confirm} onClose={() => setConfirm(false)} title="Turn on WhatsApp fee reminders?" action="Turn on" busy={turn.isPending} onConfirm={() => turn.mutate(true)}
        text="Members who allowed WhatsApp messages will get reminders on the days set below. Each message counts toward your monthly limit." />
    </>
  )
}

function Schedule({ s }: { s: Settings }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [v, setV] = useState(s)
  useEffect(() => setV(s), [s])
  const save = useWrite<Partial<Settings>, Settings>({ run: (body) => request(gymPath(gymId, '/reminders/settings'), { method: 'PATCH', body }), refresh: [[...gymKey(gymId), 'reminders']], done: 'Saved' })
  const fields = ['remindBeforeDays', 'remindOnDueDate', 'remindWhenOverdue', 'overdueRepeatEveryDays', 'maxOverdueReminders'] as const
  const change = Object.fromEntries(fields.filter((f) => v[f] !== s[f]).map((f) => [f, v[f]]))
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
  return (
    <Card>
      <H2>When to remind</H2>
      <div className="space-y-4">
        <Select label="Before the due date" value={v.remindBeforeDays} disabled={!writable} onChange={(e) => setV({ ...v, remindBeforeDays: Number(e.target.value) })}>
          {range(0, 7).map((d) => <option key={d} value={d}>{d === 0 ? 'No reminder before' : `${plural(d, 'day')} before`}</option>)}
        </Select>
        <Toggle on={v.remindOnDueDate} disabled={!writable} onChange={(on) => setV({ ...v, remindOnDueDate: on })} label="On the due date" />
        <Toggle on={v.remindWhenOverdue} disabled={!writable} onChange={(on) => setV({ ...v, remindWhenOverdue: on })} label="When overdue" />
        {v.remindWhenOverdue && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Repeat every" value={v.overdueRepeatEveryDays} disabled={!writable} onChange={(e) => setV({ ...v, overdueRepeatEveryDays: Number(e.target.value) })}>{range(1, 14).map((d) => <option key={d} value={d}>{plural(d, 'day')}</option>)}</Select>
            <Select label="At most" value={v.maxOverdueReminders} disabled={!writable} onChange={(e) => setV({ ...v, maxOverdueReminders: Number(e.target.value) })}>{range(0, 5).map((d) => <option key={d} value={d}>{d === 0 ? 'None' : plural(d, 'reminder')}</option>)}</Select>
          </div>
        )}
        <div className="flex justify-end gap-2">
          {Object.keys(change).length > 0 && <Button variant="light" onClick={() => setV(s)}>Undo</Button>}
          <Button busy={save.isPending} disabled={!writable || Object.keys(change).length === 0} onClick={() => save.mutate(change)}>Save</Button>
        </div>
      </div>
    </Card>
  )
}

function History() {
  const gymId = useGymId()
  const [status, setStatus] = useState<'ALL' | 'SENT' | 'FAILED' | 'QUEUED'>('ALL')
  const list = usePages<HistoryItem>([...gymKey(gymId), 'reminders', 'history'], gymPath(gymId, '/reminders/history'), status === 'ALL' ? {} : { status })
  return (
    <section className="mt-8">
      <H2 action={<Tabs label="Status" items={[['ALL', 'All'], ['SENT', 'Sent'], ['FAILED', 'Failed'], ['QUEUED', 'Waiting']] as const} value={status} onChange={setStatus} />}>Messages</H2>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={4} height={52} /> : list.items.length === 0
        ? <Empty icon={BellRing} title="No reminders yet" text="Reminders that go out show here." />
        : <Table label="Reminder messages">
            <thead><tr><Th>Member</Th><Th>Kind</Th><Th>For fee due</Th><Th>When</Th><Th>Status</Th></tr></thead>
            <tbody>{list.items.map((h) => {
              const [text, tone] = STATUS[h.status] ?? [h.status, 'app' as Tone]
              return (
                <Tr key={h.id}>
                  <Td>{h.member ? <a href={`#/members/${h.member.id}`} className="font-bold hover:underline">{h.member.name ?? 'Unnamed'}</a> : '—'}</Td>
                  <Td>{typeName(h.type)}</Td>
                  <Td>{h.fee ? <a href={`#/fees/all?fee=${h.fee.id}`} className="hover:underline">{formatDay(h.fee.dueDate)}</a> : '—'}</Td>
                  <Td>{fullDate(h.sentAt ?? h.failedAt ?? h.queuedAt)}</Td>
                  <Td><Tag tone={tone}>{text}</Tag>{h.outcome && <span className="ml-2 text-xs text-mute">{reasonName(h.outcome)}</span>}</Td>
                </Tr>
              )
            })}</tbody>
          </Table>}
      <LoadMore list={list} />
    </section>
  )
}
