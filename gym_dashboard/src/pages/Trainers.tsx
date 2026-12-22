import { ArrowLeft, UserMinus, UserPlus, UserRoundCog, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { AssignedMember, Member, Trainer, TrainerAssignment } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { formatPhone, fullDate, go, toIndianPhone } from '../lib'
import { MemberPicker } from '../pickers'
import { Avatar, Button, Card, Confirm, Empty, ErrorBox, H2, Head, IconButton, Input, LoadMore, Modal, Skeleton, Tag } from '../ui'

const STATUS: Record<Trainer['status'], string> = { ACTIVE: 'Active', INVITED: 'Invited', REMOVED: 'Removed' }

export default function Trainers({ trainerId }: { trainerId?: string }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [inviting, setInviting] = useState(false)
  const list = usePages<Trainer>([...gymKey(gymId), 'trainers', 'list'], gymPath(gymId, '/trainers'))
  if (trainerId) {
    const t = list.items.find((x) => x.trainerId === trainerId)
    if (list.isPending) return <Skeleton rows={3} />
    if (!t) return <Empty title="Trainer not found" action={<Button onClick={() => go('/trainers')}>All trainers</Button>} />
    return <TrainerPage t={t} />
  }
  return (
    <>
      <Head title="Trainers" sub="Trainers see the members you give them and can send them plans and verify lifts.">
        <Button icon={UserPlus} disabled={!writable} onClick={() => setInviting(true)}>Invite a trainer</Button>
      </Head>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={3} height={80} /> : list.items.length === 0
        ? <Empty icon={UserRoundCog} title="No trainers yet" text="Invite a trainer by mobile number. They join when they open CALFIT with that number." />
        : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.items.map((t) => (
            <a key={t.trainerId} href={`#/trainers/${t.trainerId}`} className="block">
              <Card tone={t.status === 'REMOVED' ? 'app' : 'white'} className="flex items-center gap-3 transition hover:ring-2 hover:ring-ink">
                <Avatar name={t.name} url={t.avatarUrl} size={48} />
                <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{t.name ?? 'Unnamed'}</p><p className="text-sm text-mute">{t.assignedMembers} {t.assignedMembers === 1 ? 'member' : 'members'}</p></div>
                <Tag tone={t.status === 'ACTIVE' ? 'mint' : t.status === 'INVITED' ? 'sky' : undefined}>{STATUS[t.status]}</Tag>
              </Card>
            </a>
          ))}</div>}
      <LoadMore list={list} />
      <Invite open={inviting} onClose={() => setInviting(false)} />
    </>
  )
}

function TrainerPage({ t }: { t: Trainer }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [removing, setRemoving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [pick, setPick] = useState<Member | null>(null)
  const key = [...gymKey(gymId), 'trainers']
  const members = usePages<AssignedMember>([...key, t.trainerId, 'members'], gymPath(gymId, `/trainers/${t.trainerId}/members`))
  const remove = useWrite<void, void>({ run: () => request(gymPath(gymId, `/trainers/${t.trainerId}`), { method: 'DELETE' }), refresh: [key, [...gymKey(gymId), 'dashboard']], done: 'Trainer removed', onDone: () => go('/trainers') })
  const assign = useWrite<Member, TrainerAssignment>({
    run: (m) => request(gymPath(gymId, `/trainers/${t.trainerId}/members/${m.memberId}`), { method: 'PUT' }),
    refresh: [key], done: (r, m) => (r.created ? `${m.name ?? 'Member'} given to ${t.name ?? 'trainer'}` : 'Already with this trainer'), onDone: () => { setPick(null); setAdding(false) },
  })
  const unassign = useWrite<string, void>({ run: (memberId) => request(gymPath(gymId, `/trainers/${t.trainerId}/members/${memberId}`), { method: 'DELETE' }), refresh: [key], done: 'Taken off' })
  const active = t.status === 'ACTIVE'
  return (
    <>
      <a href="#/trainers" className="mb-4 inline-flex items-center gap-2 font-bold text-mute hover:text-ink"><ArrowLeft size={17} />Trainers</a>
      <Card className="mb-4 flex flex-wrap items-center gap-4">
        <Avatar name={t.name} url={t.avatarUrl} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">{t.name ?? 'Unnamed'}</h1>
          <p className="text-mute">{[t.username && `@${t.username}`, t.phone ? formatPhone(t.phone) : t.phoneMasked, t.joinedAt ? `joined ${fullDate(t.joinedAt)}` : `invited ${fullDate(t.addedAt)}`].filter(Boolean).join(' · ')}</p>
        </div>
        <Tag tone={active ? 'mint' : t.status === 'INVITED' ? 'sky' : undefined}>{STATUS[t.status]}</Tag>
        {t.status !== 'REMOVED' && writable && <Button variant="ghost" className="!text-danger" icon={UserMinus} onClick={() => setRemoving(true)}>Remove</Button>}
      </Card>
      <H2 action={active && <Button sm icon={UserPlus} disabled={!writable} onClick={() => setAdding(true)}>Give a member</Button>}>Their members</H2>
      {!active && t.status === 'INVITED' && <p className="mb-3 text-mute">You can give members once they accept the invitation in the app.</p>}
      {members.error ? <ErrorBox error={members.error} onRetry={members.refetch} /> : members.isPending ? <Skeleton rows={3} height={56} /> : members.items.length === 0
        ? <Empty title="No members yet" text="Give members to this trainer. They then see them in the app." />
        : <ul className="grid gap-2 md:grid-cols-2">{members.items.map((m) => (
            <li key={m.memberId} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3">
              <Avatar name={m.name} url={m.avatarUrl} size={36} />
              <a href={`#/members/${m.memberId}`} className="min-w-0 flex-1 truncate font-bold hover:underline">{m.name ?? 'Unnamed'}</a>
              <span className="hidden text-xs text-mute sm:inline">since {fullDate(m.assignedAt)}</span>
              {writable && <IconButton icon={X} label={`Take ${m.name ?? 'member'} off`} onClick={() => unassign.mutate(m.memberId)} />}
            </li>
          ))}</ul>}
      <LoadMore list={members} />
      <Modal open={adding} onClose={() => setAdding(false)} title={`Give a member to ${t.name ?? 'trainer'}`}>
        <MemberPicker value={pick} onPick={setPick} skip={members.items.map((m) => m.memberId)} />
        <div className="mt-4 flex justify-end gap-2"><Button variant="light" onClick={() => setAdding(false)}>Cancel</Button><Button disabled={!pick} busy={assign.isPending} onClick={() => pick && assign.mutate(pick)}>Give</Button></div>
      </Modal>
      <Confirm open={removing} onClose={() => setRemoving(false)} title={`Remove ${t.name ?? 'this trainer'}?`} danger action="Remove" busy={remove.isPending} onConfirm={() => remove.mutate()}
        text="They lose access to your gym and their members. Plans they sent stay with the members." />
    </>
  )
}

function Invite({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gymId = useGymId()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setName(''); setPhone(''); setErrors({}) } }, [open])
  const invite = useWrite<{ name: string; phone: string }, Trainer>({
    run: (body) => request(gymPath(gymId, '/trainers'), { method: 'POST', body }),
    refresh: [[...gymKey(gymId), 'trainers']], done: (t) => `${t.name ?? 'Trainer'} is invited`, onDone: onClose,
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  return (
    <Modal open={open} onClose={onClose} title="Invite a trainer">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault()
        const p = toIndianPhone(phone)
        const err: Record<string, string> = {}
        if (name.trim().length < 2) err.name = 'Enter the name.'
        if (!p) err.phone = 'Enter a 10-digit Indian mobile number.'
        setErrors(err)
        if (!Object.keys(err).length && p) invite.mutate({ name: name.trim(), phone: p })
      }}>
        <Input label="Name" required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Input label="Mobile number" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} hint="They accept in the CALFIT app, signed in with this number." />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={invite.isPending}>Invite</Button></div>
      </form>
    </Modal>
  )
}
