import { Check, Search } from 'lucide-react'
import { useRef, useState } from 'react'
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

/** Picks several active members by name or phone. `chosen` keeps the picked ones, even when the search changes. */
export function MembersPicker({ chosen, onChange, skip = [] }: { chosen: Member[]; onChange: (m: Member[]) => void; skip?: string[] }) {
  const gymId = useGymId()
  const [q, setQ] = useState('')
  const query = useDebounced(q.trim())
  const list = usePages<Member>([...gymKey(gymId), 'members', 'list'], gymPath(gymId, '/members'), { status: 'ACTIVE', q: query || undefined, limit: 50 })
  const items = list.items.filter((m) => !skip.includes(m.memberId))
  const picked = new Set(chosen.map((m) => m.memberId))
  // Quick taps run before the parent re-renders, so read the latest choice, not this render's.
  const latest = useRef(chosen)
  latest.current = chosen
  const set = (next: Member[]) => { latest.current = next; onChange(next) }
  const toggle = (m: Member) => { const now = latest.current; set(now.some((x) => x.memberId === m.memberId) ? now.filter((x) => x.memberId !== m.memberId) : [...now, m]) }
  const allShown = items.length > 0 && items.every((m) => picked.has(m.memberId))
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-sm font-bold">Members{chosen.length ? ` · ${chosen.length} chosen` : ''}</span>
        {items.length > 0 && <button type="button" className="text-sm font-bold text-mute hover:text-ink" onClick={() => set(allShown ? chosen.filter((c) => !items.some((m) => m.memberId === c.memberId)) : [...chosen, ...items.filter((m) => !picked.has(m.memberId))])}>{allShown ? 'Clear these' : 'Choose all shown'}</button>}
      </div>
      <div className="relative">
        <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or phone" aria-label="Search members" className={`${fieldClass} pl-11`} />
      </div>
      <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto rounded-2xl bg-white p-1" aria-label="Members">
        {list.isPending ? <li><Skeleton rows={3} height={44} /></li> : items.length === 0 ? <li className="p-3 text-sm text-mute">{list.isFetching ? <Spinner /> : 'No active member matches.'}</li> : items.map((m) => {
          const on = picked.has(m.memberId)
          return (
            <li key={m.memberId}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(m)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${on ? 'bg-lav' : 'hover:bg-app'}`}>
                <span className={`grid size-5 shrink-0 place-items-center rounded-md border-2 ${on ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{on && <Check size={13} strokeWidth={3} />}</span>
                <Avatar name={m.name} url={m.avatarUrl} size={32} />
                <span className="min-w-0 flex-1"><span className="block truncate font-bold">{m.name ?? 'Unnamed'}</span><span className="block text-xs text-mute">{m.phone ? formatPhone(m.phone) : m.phoneMasked}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
      <LoadMore list={list} />
    </div>
  )
}
