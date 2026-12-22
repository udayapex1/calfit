import { useQuery } from '@tanstack/react-query'
import { Download, FileUp, Search, UserPlus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Member, MemberDetail, MemberSummary } from '@shared/types.ts'
import { fieldErrors, gymPath, request, usePages, useWrite } from '../api'
import { gymKey, useGymId, useWritable } from '../gym'
import { dayOf, formatDay, formatPhone, go, saveCsv, todayIST, toIndianPhone, useDebounced, useRoute } from '../lib'
import { Avatar, Button, Empty, fieldClass, Head, Input, LoadMore, Modal, Skeleton, ErrorBox, Table, Tabs, Tag, Td, Th, Tr, type Tone } from '../ui'

export const MEMBER_STATUS: Record<Member['status'], [string, Tone]> = {
  ACTIVE: ['Active', 'mint'], INVITED: ['Invited', 'sky'], PENDING: ['Waiting', 'lemon'], REMOVED: ['Removed', 'app'], REJECTED: ['Rejected', 'app'],
}
const FILTERS = [['ALL', 'Current'], ['ACTIVE', 'Active'], ['INVITED', 'Invited'], ['PENDING', 'Waiting'], ['REMOVED', 'Removed'], ['REJECTED', 'Rejected']] as const
type Filter = (typeof FILTERS)[number][0]

export default function Members() {
  const gymId = useGymId()
  const { params } = useRoute()
  const { writable } = useWritable()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'name' | 'joinDate'>('name')
  const query = useDebounced(q.trim())
  const [adding, setAdding] = useState(params.get('add') === '1')
  const [exporting, setExporting] = useState(false)
  const summary = useQuery({ queryKey: [...gymKey(gymId), 'members', 'summary'], queryFn: ({ signal }) => request<MemberSummary>(gymPath(gymId, '/members/summary'), { signal }) })
  const list = usePages<Member>([...gymKey(gymId), 'members', 'list'], gymPath(gymId, '/members'), { status: filter === 'ALL' ? undefined : filter, q: query || undefined, sort, order: sort === 'joinDate' ? 'desc' : 'asc' })
  const count = (f: Filter) => (!summary.data ? undefined : f === 'ALL' ? summary.data.active + summary.data.invited : summary.data[f.toLowerCase() as keyof MemberSummary])

  // Every page of the current filter, then one file.
  async function exportCsv() {
    setExporting(true)
    try {
      const all: Member[] = []
      let cursor: string | undefined
      do {
        const page = await request<{ items: Member[]; nextCursor: string | null }>(gymPath(gymId, '/members'), { query: { status: filter === 'ALL' ? undefined : filter, q: query || undefined, sort, limit: 100, cursor } })
        all.push(...page.items)
        cursor = page.nextCursor ?? undefined
      } while (cursor && all.length < 5000)
      saveCsv(`members-${todayIST()}.csv`, ['Name', 'Phone', 'Status', 'Joined', 'Added', 'WhatsApp reminders'],
        all.map((m) => [m.name, m.phone ?? m.phoneMasked, MEMBER_STATUS[m.status][0], m.joinedAt ? dayOf(m.joinedAt) : '', dayOf(m.addedAt), m.whatsappConsent ? 'Yes' : 'No']))
    } finally { setExporting(false) }
  }

  return (
    <>
      <Head title="Members" sub={summary.data ? `${summary.data.active} active · ${summary.data.invited} invited · ${summary.data.pending} waiting` : 'Everyone in your gym'}>
        <Button variant="light" icon={Download} busy={exporting} onClick={() => void exportCsv()}>Export</Button>
        <Button variant="light" icon={FileUp} onClick={() => go('/members/import')}>Import CSV</Button>
        <Button icon={UserPlus} disabled={!writable} onClick={() => setAdding(true)}>Add member</Button>
      </Head>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or phone" aria-label="Search members" className={`${fieldClass} pl-11`} />
        </div>
        <Tabs label="Status" items={FILTERS.map(([v, t]) => [v, count(v) !== undefined ? `${t} ${count(v)}` : t] as const)} value={filter} onChange={setFilter} />
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as 'name' | 'joinDate')} className="min-h-10 rounded-full border border-line bg-white px-4 text-sm font-bold">
          <option value="name">Name A–Z</option><option value="joinDate">Newest first</option>
        </select>
      </div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={6} height={56} /> : list.items.length === 0
        ? <Empty icon={Users} title={query ? 'Nobody matches' : 'No members here'} text={query ? 'Try another name or number.' : 'Add members, import a CSV, or share your join code from Gym settings.'} />
        : <Table label="Members">
            <thead><tr><Th>Member</Th><Th>Phone</Th><Th>Status</Th><Th>Joined</Th><Th>WhatsApp</Th></tr></thead>
            <tbody>{list.items.map((m) => (
              <Tr key={m.memberId} onClick={() => go(`/members/${m.memberId}`)}>
                <Td><a href={`#/members/${m.memberId}`} className="flex items-center gap-3 font-bold" onClick={(e) => e.stopPropagation()}><Avatar name={m.name} url={m.avatarUrl} size={36} /><span>{m.name ?? 'Unnamed'}{m.username && <span className="block text-xs font-medium text-mute">@{m.username}</span>}</span></a></Td>
                <Td className="tabular">{m.phone ? formatPhone(m.phone) : m.phoneMasked ?? '—'}</Td>
                <Td><Tag tone={MEMBER_STATUS[m.status][1]}>{MEMBER_STATUS[m.status][0]}</Tag>{!m.registered && m.status === 'INVITED' && <span className="ml-1 text-xs text-mute">no app yet</span>}</Td>
                <Td>{m.joinedAt ? formatDay(dayOf(m.joinedAt)) : '—'}</Td>
                <Td>{m.whatsappConsent ? 'Yes' : 'No'}</Td>
              </Tr>
            ))}</tbody>
          </Table>}
      <LoadMore list={list} />
      <AddMember open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

export function AddMember({ open, onClose }: { open: boolean; onClose: () => void }) {
  const gymId = useGymId()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setName(''); setPhone(''); setErrors({}) } }, [open])
  const add = useWrite<{ name: string; phone: string }, MemberDetail>({
    run: (body) => request(gymPath(gymId, '/members'), { method: 'POST', body }),
    refresh: [gymKey(gymId)],
    done: (m) => `${m.name ?? 'Member'} is invited. They join when they open CALFIT with this number.`,
    onDone: (m) => { onClose(); go(`/members/${m.memberId}`) },
    onFail: (e) => { const f = fieldErrors(e); if (Object.keys(f).length) { setErrors(f); return true } },
  })
  const submit = () => {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = 'Enter the name.'
    const p = toIndianPhone(phone)
    if (!p) e.phone = 'Enter a 10-digit Indian mobile number.'
    setErrors(e)
    if (!Object.keys(e).length && p) add.mutate({ name: name.trim(), phone: p })
  }
  return (
    <Modal open={open} onClose={onClose} title="Add a member">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Input label="Name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={80} />
        <Input label="Mobile number" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} placeholder="98765 43210" hint="They join your gym when they sign in to the CALFIT app with this number." />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" busy={add.isPending}>Add member</Button></div>
      </form>
    </Modal>
  )
}
