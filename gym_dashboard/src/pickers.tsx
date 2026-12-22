import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import type { Member } from '@shared/types.ts'
import { gymPath, usePages } from './api'
import { gymKey, useGymId } from './gym'
import { formatPhone, useDebounced } from './lib'
import { Avatar, fieldClass, LoadMore, Skeleton, Spinner } from './ui'

/** Finds an active member by name or phone. */
export function MemberPicker({ value, onPick, label = 'Member', skip = [] }: { value: Member | null; onPick: (m: Member) => void; label?: string; skip?: string[] }) {
  const gymId = useGymId()
  const [q, setQ] = useState('')
  const query = useDebounced(q.trim())
  const list = usePages<Member>([...gymKey(gymId), 'members', 'list'], gymPath(gymId, '/members'), { status: 'ACTIVE', q: query || undefined, limit: 20 })
  const items = list.items.filter((m) => !skip.includes(m.memberId))
  return (
    <div>
      <span className="mb-1.5 block text-sm font-bold">{label}</span>
      <div className="relative">
        <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or phone" aria-label={`Search ${label.toLowerCase()}`} className={`${fieldClass} pl-11`} />
      </div>
      <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-2xl bg-white p-1" aria-label="Members">
        {list.isPending ? <li><Skeleton rows={3} height={44} /></li> : items.length === 0 ? <li className="p-3 text-sm text-mute">{list.isFetching ? <Spinner /> : 'No active member matches.'}</li> : items.map((m) => {
          const on = value?.memberId === m.memberId
          return (
            <li key={m.memberId}>
              <button type="button" aria-pressed={on} onClick={() => onPick(m)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${on ? 'bg-ink text-white' : 'hover:bg-app'}`}>
                <Avatar name={m.name} url={m.avatarUrl} size={32} />
                <span className="min-w-0 flex-1"><span className="block truncate font-bold">{m.name ?? 'Unnamed'}</span><span className={`block text-xs ${on ? 'text-white/70' : 'text-mute'}`}>{m.phone ? formatPhone(m.phone) : m.phoneMasked}</span></span>
                {on && <Check size={17} />}
              </button>
            </li>
          )
        })}
      </ul>
      <LoadMore list={list} />
    </div>
  )
}
