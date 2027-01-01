import { Search, Users as UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { usePages } from '../api'
import { go, useDebounced } from '../lib'
import { Avatar, Empty, ErrorBox, fieldClass, Head, LoadMore, Skeleton, Table, Tabs, Tag, Td, Th, Tr } from '../ui'
import { day } from './shared'
import type { AdminUser } from './types'

const STATUSES = [['', 'Everyone'], ['SUSPENDED', 'Suspended'], ['DELETED', 'Deleted']] as const
type Status = (typeof STATUSES)[number][0]
export const ROLE = { OWNER: 'Owner', TRAINER: 'Trainer', MEMBER: 'Member' } as const

export default function Users() {
  const [status, setStatus] = useState<Status>('')
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const list = usePages<AdminUser>(['admin', 'users'], '/admin/users', { q: q.length >= 2 ? q : undefined, status: status || undefined })
  return (
    <div>
      <Head title="People" sub="Everyone who signed in to CALFIT. Phone numbers are hidden here." />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative md:w-80">
          <span className="sr-only">Search people</span>
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, username or email" className={`${fieldClass} pl-11`} />
        </label>
        <Tabs label="Status" items={STATUSES} value={status} onChange={setStatus} />
      </div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={6} /> : list.items.length === 0 ? (
        <Empty icon={UsersIcon} title="Nobody found" text={q ? 'Try another name, username or email.' : undefined} />
      ) : (
        <>
          <Table label="People">
            <thead><tr><Th>Person</Th><Th>Email</Th><Th>Gyms</Th><Th>Joined</Th></tr></thead>
            <tbody>
              {list.items.map((u) => (
                <Tr key={u.id} onClick={() => go(`/admin/users/${u.id}`)}>
                  <Td>
                    <span className="flex items-center gap-3">
                      <Avatar name={u.name} url={u.avatarUrl} size={36} />
                      <span className="min-w-0">
                        <a href={`#/admin/users/${u.id}`} className="block truncate font-bold hover:underline">{u.name ?? 'No name yet'}</a>
                        <span className="flex flex-wrap gap-1 text-xs text-mute">{u.username ? `@${u.username}` : ''}
                          {u.platformRole === 'ADMIN' && <Tag tone="lav">Admin</Tag>}
                          {u.status !== 'ACTIVE' && <Tag tone="danger">{u.status === 'SUSPENDED' ? 'Suspended' : 'Deleted'}</Tag>}</span>
                      </span>
                    </span>
                  </Td>
                  <Td className="text-mute">{u.email ?? '—'}</Td>
                  <Td>{u.gyms.length ? u.gyms.map((g) => `${g.gymName} (${ROLE[g.role]})`).join(', ') : <span className="text-mute">—</span>}</Td>
                  <Td className="text-mute">{day(u.createdAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <LoadMore list={list} />
        </>
      )}
    </div>
  )
}
