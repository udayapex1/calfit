import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Pencil, Plus, Trash2, UserPlus, UsersRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { GroupMember, Member, Page, Trainer, TrainerGroup } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { fullDate, go, plural } from '../lib'
import { MembersPicker } from '../pickers'
import { Avatar, Button, Card, Confirm, Empty, ErrorBox, H2, Head, IconButton, Input, LoadMore, Modal, Select, Skeleton } from '../ui'
import { TrainerTabs } from './Trainers'

const useGroups = () => {
  const gymId = useGymId()
  return useQuery({ queryKey: [...gymKey(gymId), 'groups'], queryFn: ({ signal }) => request<{ items: TrainerGroup[] }>(gymPath(gymId, '/trainer-groups'), { signal }) })
}
/** Active trainers, for choosing who runs a group. */
const useActiveTrainers = () => {
  const gymId = useGymId()
  return useQuery({ queryKey: [...gymKey(gymId), 'trainers', 'active'], queryFn: ({ signal }) => request<Page<Trainer>>(gymPath(gymId, '/trainers'), { signal, query: { status: 'ACTIVE', limit: 100 } }) })
}

export default function Groups({ groupId }: { groupId?: string }) {
  const { writable } = useWritable()
  const groups = useGroups()
  const [making, setMaking] = useState(false)
  if (groupId) {
    if (groups.isPending) return <Skeleton rows={3} />
    const g = groups.data?.items.find((x) => x.groupId === groupId)
    if (!g) return <Empty title="Group not found" action={<Button onClick={() => go('/trainers/groups')}>All groups</Button>} />
    return <GroupPage g={g} />
  }
  return (
    <>
      <Head title="Trainers" sub="Put members in groups, like Morning batch, and give each group a trainer. The trainer sees everyone in their groups and can send them plans.">
        <Button icon={Plus} disabled={!writable} onClick={() => setMaking(true)}>New group</Button>
      </Head>
      <TrainerTabs on="groups" />
      {groups.error ? <ErrorBox error={groups.error} onRetry={groups.refetch} /> : groups.isPending ? <Skeleton rows={3} height={80} /> : !groups.data.items.length
        ? <Empty icon={UsersRound} title="No groups yet" text="A group gives many members to one trainer at once. New members can join the group later." action={writable ? <Button sm icon={Plus} onClick={() => setMaking(true)}>Make the first group</Button> : undefined} />
        : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{groups.data.items.map((g) => (
            <a key={g.groupId} href={`#/trainers/groups/${g.groupId}`} className="block">
              <Card className="flex h-full flex-col gap-3 transition hover:ring-2 hover:ring-ink">
                <div className="flex items-start justify-between gap-2"><p className="text-lg font-extrabold">{g.name}</p><span className="rounded-full bg-lav px-3 py-1 text-xs font-bold">{plural(g.memberCount, 'member')}</span></div>
                {g.trainer
                  ? <p className="mt-auto flex items-center gap-2 text-sm"><Avatar name={g.trainer.name} url={g.trainer.avatarUrl} size={28} /><span className="font-bold">{g.trainer.name ?? 'Trainer'}</span></p>
                  : <p className="mt-auto text-sm font-bold text-danger">No trainer yet</p>}
              </Card>
            </a>
          ))}</div>}
      <NewGroup open={making} onClose={() => setMaking(false)} />
    </>
  )
}

function TrainerSelect({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const trainers = useActiveTrainers()
  const items = trainers.data?.items ?? []
  return (
    <Select label="Trainer" value={value} onChange={(e) => onChange(e.target.value)} error={error}
      hint={trainers.data && !items.length ? 'No active trainer yet. Invite one on the Trainers tab; you can choose them later.' : undefined}>
      <option value="">No trainer for now</option>
      {items.map((t) => <option key={t.trainerId} value={t.trainerId}>{t.name ?? 'Unnamed'}</option>)}
    </Select>
  )
}

function NewGroup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gymId = useGymId()
  const [name, setName] = useState('')
  const [trainerId, setTrainerId] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setName(''); setTrainerId(''); setMembers([]); setErrors({}) } }, [open])
  const make = useWrite<void, TrainerGroup>({
    run: () => request(gymPath(gymId, '/trainer-groups'), { method: 'POST', body: { name: name.trim(), trainerId: trainerId || null, ...(members.length ? { memberIds: members.map((m) => m.memberId) } : {}) } }),
    refresh: [[...gymKey(gymId), 'groups'], [...gymKey(gymId), 'trainers']], done: (g) => `${g.name} is ready`, onDone: (g) => { onClose(); go(`/trainers/groups/${g.groupId}`) },
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  return (
    <Modal open={open} onClose={onClose} title="New group" wide>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) { setErrors({ name: 'Name the group.' }); return } make.mutate() }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" required autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="Morning batch" />
          <TrainerSelect value={trainerId} onChange={setTrainerId} error={errors.trainerId} />
        </div>
        <MembersPicker chosen={members} onChange={setMembers} />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={make.isPending}>Make the group</Button></div>
      </form>
    </Modal>
  )
}

function GroupPage({ g }: { g: TrainerGroup }) {
  const gymId = useGymId()
  const { writable } = useWritable()
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [picked, setPicked] = useState<Member[]>([])
  const groupsKey = [...gymKey(gymId), 'groups']
  const refresh = [groupsKey, [...gymKey(gymId), 'trainers']]
  const path = gymPath(gymId, `/trainer-groups/${g.groupId}`)
  const members = usePages<GroupMember>([...groupsKey, g.groupId, 'members'], `${path}/members`)
  const change = useWrite<Record<string, unknown>, TrainerGroup>({ run: (body) => request(path, { method: 'PATCH', body }), refresh, done: 'Saved', onDone: () => setRenaming(false) })
  const add = useWrite<void, { added: number }>({ run: () => request(`${path}/members`, { method: 'PUT', body: { memberIds: picked.map((m) => m.memberId) } }), refresh, done: (r) => `${plural(r.added, 'member')} added`, onDone: () => { setAdding(false); setPicked([]) } })
  const takeOut = useWrite<string, void>({ run: (memberId) => request(`${path}/members/${memberId}`, { method: 'DELETE' }), refresh, done: 'Taken out of the group' })
  const remove = useWrite<void, void>({ run: () => request(path, { method: 'DELETE' }), refresh, done: 'Group deleted', onDone: () => go('/trainers/groups') })
  return (
    <>
      <a href="#/trainers/groups" className="mb-4 inline-flex items-center gap-2 font-bold text-mute hover:text-ink"><ArrowLeft size={17} />Groups</a>
      <Card className="mb-4 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><h1 className="text-2xl font-extrabold">{g.name}</h1>{writable && <IconButton icon={Pencil} label="Rename" onClick={() => setRenaming(true)} />}</div>
          <p className="text-mute">{plural(g.memberCount, 'member')} · made {fullDate(g.createdAt)}</p>
        </div>
        <div className="w-full sm:w-72"><TrainerSelect value={g.trainer?.trainerId ?? ''} onChange={(v) => change.mutate({ trainerId: v || null })} /></div>
        {writable && <Button variant="ghost" className="!text-danger" icon={Trash2} onClick={() => setDeleting(true)}>Delete</Button>}
      </Card>
      {!g.trainer && <p className="mb-3 rounded-2xl bg-sun p-3 text-sm font-bold">This group has no trainer. Choose one above so they can see these members.</p>}
      <H2 action={<Button sm icon={UserPlus} disabled={!writable} onClick={() => setAdding(true)}>Add members</Button>}>Members</H2>
      {members.error ? <ErrorBox error={members.error} onRetry={members.refetch} /> : members.isPending ? <Skeleton rows={3} height={56} /> : members.items.length === 0
        ? <Empty title="No members in this group" text="Add members. Their trainer sees them in the app straight away." />
        : <ul className="grid gap-2 md:grid-cols-2">{members.items.map((m) => (
            <li key={m.memberId} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3">
              <Avatar name={m.name} url={m.avatarUrl} size={36} />
              <a href={`#/members/${m.memberId}`} className="min-w-0 flex-1 truncate font-bold hover:underline">{m.name ?? 'Unnamed'}</a>
              {writable && <IconButton icon={X} label={`Take ${m.name ?? 'member'} out`} onClick={() => takeOut.mutate(m.memberId)} />}
            </li>
          ))}</ul>}
      <LoadMore list={members} />
      <Modal open={adding} onClose={() => setAdding(false)} title={`Add members to ${g.name}`} wide>
        <MembersPicker chosen={picked} onChange={setPicked} skip={members.items.map((m) => m.memberId)} />
        <div className="mt-4 flex justify-end gap-2"><Button variant="light" onClick={() => setAdding(false)}>Cancel</Button><Button disabled={!picked.length} busy={add.isPending} onClick={() => add.mutate()}>Add {picked.length ? plural(picked.length, 'member') : ''}</Button></div>
      </Modal>
      <Rename open={renaming} onClose={() => setRenaming(false)} name={g.name} busy={change.isPending} onSave={(name) => change.mutate({ name })} />
      <Confirm open={deleting} onClose={() => setDeleting(false)} title={`Delete ${g.name}?`} danger action="Delete" busy={remove.isPending} onConfirm={() => remove.mutate()}
        text="The members stay in your gym and keep their plans. The trainer stops seeing those who were only in this group." />
    </>
  )
}

function Rename({ open, onClose, name, busy, onSave }: { open: boolean; onClose: () => void; name: string; busy: boolean; onSave: (name: string) => void }) {
  const [v, setV] = useState(name)
  useEffect(() => { if (open) setV(name) }, [open, name])
  return (
    <Modal open={open} onClose={onClose} title="Rename the group">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (v.trim().length >= 2) onSave(v.trim()) }}>
        <Input label="Name" required autoFocus maxLength={40} value={v} onChange={(e) => setV(e.target.value)} />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy} disabled={v.trim().length < 2}>Save</Button></div>
      </form>
    </Modal>
  )
}
