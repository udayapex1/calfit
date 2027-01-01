import { History } from 'lucide-react'
import { usePages } from '../api'
import { ago } from '../lib'
import { Card, Empty, ErrorBox, Head, LoadMore, Skeleton } from '../ui'
import { describe } from './shared'
import type { AuditEntry } from './types'

export default function Activity() {
  const list = usePages<AuditEntry>(['admin', 'activity'], '/admin/activity')
  return (
    <div>
      <Head title="Admin log" sub="Every change made from this panel or with the admin key, newest first." />
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={6} height={56} /> : list.items.length === 0 ? (
        <Empty icon={History} title="Nothing yet" text="Payments you record, trials you extend and reports you answer show up here." />
      ) : (
        <Card>
          <ul className="divide-y divide-line/60">
            {list.items.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <span className="min-w-0">
                  <span className="block font-bold">{describe(e)}</span>
                  <span className="text-sm text-mute">
                    {e.actorName ?? (e.actorId ? 'An admin' : 'Admin key')}
                    {e.gymId && e.gymName && <> · <a href={`#/admin/gyms/${e.gymId}`} className="hover:underline">{e.gymName}</a></>}
                    {e.entityType === 'user' && e.entityId && <> · <a href={`#/admin/users/${e.entityId}`} className="hover:underline">view person</a></>}
                  </span>
                </span>
                <span className="text-sm text-mute">{ago(e.createdAt)}</span>
              </li>
            ))}
          </ul>
          <LoadMore list={list} />
        </Card>
      )}
    </div>
  )
}
