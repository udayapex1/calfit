import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Archive, CalendarCheck, ClipboardList, Dumbbell, Plus, Salad, Send, UserMinus, UserRoundCog } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CheckInResult, Fee, MemberDetail, PlanAssignment, PlansSent, TemplateSummary, Trainer } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { formatDay, formatPhone, fullDate, go } from '../lib'
import { AssignFee, FeeModal, FeeTable } from './Fees'
import { MEMBER_STATUS } from './Members'
import { Avatar, Button, Card, Confirm, Empty, ErrorBox, H2, Input, Loaded, LoadMore, Modal, Select, Skeleton, Tabs, Tag, TextArea } from '../ui'

const TABS = [['overview', 'Overview'], ['fees', 'Fees'], ['plans', 'Plans sent']] as const
type Tab = (typeof TABS)[number][0]

export default function MemberPage({ memberId, tab: rawTab }: { memberId: string; tab: string }) {
  const gymId = useGymId()
  const tab: Tab = TABS.some(([t]) => t === rawTab) ? (rawTab as Tab) : 'overview'
  const member = useQuery({ queryKey: [...gymKey(gymId), 'members', memberId], queryFn: ({ signal }) => request<MemberDetail>(gymPath(gymId, `/members/${memberId}`), { signal }) })
  return (
    <>
      <a href="#/members" className="mb-4 inline-flex items-center gap-2 font-bold text-mute hover:text-ink"><ArrowLeft size={17} />Members</a>
      <Loaded query={member} rows={4}>{(m) => (
        <>
          <Card className="mb-4 flex flex-wrap items-center gap-4">
            <Avatar name={m.name} url={m.avatarUrl} size={64} />
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-extrabold sm:text-3xl">{m.name ?? 'Unnamed'}</h1>
              <p className="text-mute">{[m.username && `@${m.username}`, m.phone ? formatPhone(m.phone) : m.phoneMasked].filter(Boolean).join(' · ')}</p>
            </div>
            <Tag tone={MEMBER_STATUS[m.status][1]}>{MEMBER_STATUS[m.status][0]}</Tag>
          </Card>
          <div className="mb-4"><Tabs label="Section" items={TABS} value={tab} onChange={(t) => go(`/members/${memberId}?tab=${t}`)} /></div>
          {tab === 'overview' && <Overview m={m} />}
          {tab === 'fees' && <MemberFees m={m} />}
          {tab === 'plans' && <MemberPlans m={m} />}
        </>
      )}</Loaded>
    </>
  )
}

function Overview({ m }: { m: MemberDetail }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [removing, setRemoving] = useState(false)
  const [trainer, setTrainer] = useState(false)
  const present = useWrite<void, CheckInResult>({
    run: () => request(gymPath(gymId, `/members/${m.memberId}/check-ins`), { method: 'POST' }),
    refresh: [[...gymKey(gymId), 'attendance'], [...gymKey(gymId), 'dashboard']],
    done: (r) => `Marked present. Streak ${r.streak.currentStreak} ${r.streak.currentStreak === 1 ? 'day' : 'days'}.`,
  })
  const remove = useWrite<void, void>({
    run: () => request(gymPath(gymId, `/members/${m.memberId}`), { method: 'DELETE' }),
    refresh: [gymKey(gymId)], done: `${m.name ?? 'Member'} removed`, onDone: () => go('/members'),
  })
  const rows: [string, string][] = [
    ['Status', MEMBER_STATUS[m.status][0]],
    ['Has the app', m.registered ? 'Yes' : 'Not yet'],
    ['Added', fullDate(m.addedAt)],
    ['Joined', m.joinedAt ? fullDate(m.joinedAt) : '—'],
    ['WhatsApp fee reminders', m.whatsappConsent ? `Allowed${m.whatsappConsentAt ? ` on ${formatDay(m.whatsappConsentAt.slice(0, 10))}` : ''}` : 'Not allowed'],
  ]
  if (m.removedAt) rows.push(['Removed', fullDate(m.removedAt)])
  const active = m.status === 'ACTIVE'
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Card>
        <H2>Details</H2>
        <dl className="divide-y divide-line/60">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-mute">{k}</dt><dd className="text-right font-bold">{v}</dd></div>)}</dl>
      </Card>
      <div className="space-y-3">
        {active && <Button className="w-full" icon={CalendarCheck} busy={present.isPending} disabled={!writable} onClick={() => present.mutate()}>Mark present today</Button>}
        <Button variant="light" className="w-full" icon={Plus} disabled={!writable || m.status === 'REMOVED' || m.status === 'REJECTED'} onClick={() => go(`/members/${m.memberId}?tab=fees`)}>Fees</Button>
        {active && <Button variant="light" className="w-full" icon={Send} disabled={!writable} onClick={() => go(`/members/${m.memberId}?tab=plans`)}>Send a workout or diet</Button>}
        {active && <Button variant="light" className="w-full" icon={UserRoundCog} disabled={!writable} onClick={() => setTrainer(true)}>Give a trainer</Button>}
        {(m.status === 'ACTIVE' || m.status === 'INVITED') && <Button variant="ghost" className="w-full !text-danger" icon={UserMinus} disabled={!writable} onClick={() => setRemoving(true)}>Remove from gym</Button>}
      </div>
      <Confirm open={removing} onClose={() => setRemoving(false)} title={`Remove ${m.name ?? 'this member'}?`} danger action="Remove" busy={remove.isPending} onConfirm={() => remove.mutate()}
        text="They leave your gym. Their past fees and attendance stay in your records." />
      <TrainerPicker open={trainer} onClose={() => setTrainer(false)} m={m} />
    </div>
  )
}

function TrainerPicker({ open, onClose, m }: { open: boolean; onClose: () => void; m: MemberDetail }) {
  const gymId = useGymId()
  const trainers = usePages<Trainer>([...gymKey(gymId), 'trainers', 'list'], gymPath(gymId, '/trainers'), {}, open)
  const active = trainers.items.filter((t) => t.status === 'ACTIVE')
  const give = useWrite<Trainer, unknown>({
    run: (t) => request(gymPath(gymId, `/trainers/${t.trainerId}/members/${m.memberId}`), { method: 'PUT' }),
    refresh: [[...gymKey(gymId), 'trainers']], done: (_, t) => `${m.name ?? 'Member'} is now with ${t.name ?? 'the trainer'}`, onDone: onClose,
  })
  return (
    <Modal open={open} onClose={onClose} title="Give a trainer">
      {trainers.isPending ? <Skeleton rows={3} height={52} /> : trainers.error ? <ErrorBox error={trainers.error} onRetry={trainers.refetch} /> : active.length === 0
        ? <Empty icon={UserRoundCog} title="No active trainers" text="Invite trainers on the Trainers page. They become active when they open the app." action={<Button onClick={() => go('/trainers')}>Go to trainers</Button>} />
        : <ul className="space-y-2">{active.map((t) => (
            <li key={t.trainerId}><button type="button" disabled={give.isPending} onClick={() => give.mutate(t)} className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left hover:ring-2 hover:ring-ink">
              <Avatar name={t.name} url={t.avatarUrl} size={36} /><span className="flex-1 font-bold">{t.name ?? 'Unnamed'}</span><span className="text-sm text-mute">{t.assignedMembers} members</span>
            </button></li>
          ))}</ul>}
      <p className="mt-3 text-sm text-mute">A member can have more than one trainer. Change who has whom on the Trainers page.</p>
    </Modal>
  )
}

function MemberFees({ m }: { m: MemberDetail }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const fees = usePages<Fee>([...gymKey(gymId), 'fees', 'list'], gymPath(gymId, '/fees'), { memberId: m.memberId })
  const canAdd = writable && (m.status === 'ACTIVE' || m.status === 'INVITED')
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Plus} disabled={!canAdd} onClick={() => setAdding(true)}>Add a fee</Button></div>
      {fees.error ? <ErrorBox error={fees.error} onRetry={fees.refetch} /> : fees.isPending ? <Skeleton rows={3} height={56} /> : fees.items.length === 0
        ? <Empty title="No fees yet" text="Add a fee to track what this member owes and pays." />
        : <FeeTable fees={fees.items} showMember={false} open={(f) => setOpen(f.feeId)} />}
      <LoadMore list={fees} />
      <AssignFee open={adding} onClose={() => setAdding(false)} member={m} onDone={(f) => setOpen(f.feeId)} />
      {open && <FeeModal feeId={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function MemberPlans({ m }: { m: MemberDetail }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [sending, setSending] = useState(false)
  const key = [...gymKey(gymId), 'sent-plans', m.memberId]
  const plans = usePages<PlanAssignment>(key, gymPath(gymId, `/members/${m.memberId}/plans`))
  const archive = useWrite<string, PlanAssignment>({ run: (id) => request(gymPath(gymId, `/plan-assignments/${id}/archive`), { method: 'POST' }), refresh: [key], done: 'Plan archived' })
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={Send} disabled={!writable || m.status !== 'ACTIVE'} onClick={() => setSending(true)}>Send a plan</Button></div>
      {plans.error ? <ErrorBox error={plans.error} onRetry={plans.refetch} /> : plans.isPending ? <Skeleton rows={3} /> : plans.items.length === 0
        ? <Empty icon={ClipboardList} title="No plans sent yet" text="Send a workout or diet from your templates. It shows in the member's app." />
        : <ul className="grid gap-3 md:grid-cols-2">{plans.items.map((p) => (
            <Card key={p.assignmentId} tone={p.status === 'ACTIVE' ? (p.kind === 'WORKOUT' ? 'sky' : 'mint') : 'app'} className="flex flex-col gap-2">
              <div className="flex items-start gap-2">
                {p.kind === 'WORKOUT' ? <Dumbbell size={20} /> : <Salad size={20} />}
                <h3 className="flex-1 font-extrabold">{p.title}</h3>
                {p.status === 'ARCHIVED' ? <Tag>Archived</Tag> : p.viewedAt ? <Tag tone="white">Seen</Tag> : <Tag tone="white">Not seen yet</Tag>}
              </div>
              <p className="text-sm">Sent {fullDate(p.sentAt)} by {p.assignedBy.name ?? 'you'}{p.startDate && ` · from ${formatDay(p.startDate)}`}{p.endDate && ` to ${formatDay(p.endDate)}`}</p>
              {p.note && <p className="text-sm italic">“{p.note}”</p>}
              {p.status === 'ACTIVE' && writable && <Button variant="soft" sm icon={Archive} className="self-start" busy={archive.isPending && archive.variables === p.assignmentId} onClick={() => archive.mutate(p.assignmentId)}>Archive</Button>}
            </Card>
          ))}</ul>}
      <LoadMore list={plans} />
      <SendPlans open={sending} onClose={() => setSending(false)} m={m} />
    </>
  )
}

function SendPlans({ open, onClose, m }: { open: boolean; onClose: () => void; m: MemberDetail }) {
  const gymId = useGymId()
  const workouts = usePages<TemplateSummary>([...gymKey(gymId), 'templates', 'WORKOUT', 'list'], gymPath(gymId, '/workout-templates'), {}, open)
  const diets = usePages<TemplateSummary>([...gymKey(gymId), 'templates', 'DIET', 'list'], gymPath(gymId, '/diet-templates'), {}, open)
  const [workout, setWorkout] = useState('')
  const [diet, setDiet] = useState('')
  const [note, setNote] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setWorkout(''); setDiet(''); setNote(''); setStart(''); setEnd(''); setErrors({}) } }, [open])
  const send = useWrite<Record<string, string | undefined>, PlansSent>({
    run: (body) => request(gymPath(gymId, `/members/${m.memberId}/plans`), { method: 'POST', body }),
    refresh: [[...gymKey(gymId), 'sent-plans', m.memberId], [...gymKey(gymId), 'dashboard']], done: 'Sent. They get a notification.', onDone: onClose,
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const none = !workouts.isPending && !diets.isPending && workouts.items.length === 0 && diets.items.length === 0
  return (
    <Modal open={open} onClose={onClose} title={`Send to ${m.name ?? 'member'}`}>
      {none ? <Empty icon={ClipboardList} title="No templates yet" text="Make a workout or diet template first. You can send it to many members." action={<Button onClick={() => go('/templates')}>Go to plans</Button>} /> : (
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault()
          if (!workout && !diet) return setErrors({ workoutTemplateId: 'Choose a workout, a diet or both.' })
          send.mutate({ workoutTemplateId: workout || undefined, dietTemplateId: diet || undefined, note: note.trim() || undefined, startDate: start || undefined, endDate: end || undefined })
        }}>
          <Select label="Workout" value={workout} onChange={(e) => setWorkout(e.target.value)} error={errors.workoutTemplateId}><option value="">None</option>{workouts.items.map((t) => <option key={t.templateId} value={t.templateId}>{t.title}</option>)}</Select>
          <Select label="Diet" value={diet} onChange={(e) => setDiet(e.target.value)} error={errors.dietTemplateId}><option value="">None</option>{diets.items.map((t) => <option key={t.templateId} value={t.templateId}>{t.title}</option>)}</Select>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="From" type="date" value={start} onChange={(e) => setStart(e.target.value)} error={errors.startDate} />
            <Input label="To" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} error={errors.endDate} />
          </div>
          <TextArea label="Note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} error={errors.note} placeholder="Start light this week." />
          <p className="text-sm text-mute">A plan of the same kind sent before is archived.</p>
          <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" icon={Send} busy={send.isPending}>Send</Button></div>
        </form>
      )}
    </Modal>
  )
}
