import { Building2, Search } from 'lucide-react'
import { useState } from 'react'
import { usePages } from '../api'
import { go, useDebounced } from '../lib'
import { Empty, fieldClass, Head, LoadMore, Skeleton, ErrorBox, Table, Tabs, Tag, Td, Th, Tr } from '../ui'
import { day, PlanTag } from './shared'
import type { AdminGym } from './types'

const PLANS = [['', 'All'], ['TRIAL', 'Free trial'], ['ACTIVE', 'Paid'], ['GRACE', 'Grace'], ['READ_ONLY', 'Read-only']] as const
type Plan = (typeof PLANS)[number][0]

/** When the current plan runs out. */
export function until(g: AdminGym): string {
  const s = g.subscription
  if (!s) return '—'
  if (s.status === 'TRIAL') return `Trial ends ${day(s.trialEndsAt)}`
  if (s.status === 'ACTIVE') return s.currentPeriodEnd ? `Paid until ${day(s.currentPeriodEnd)}` : 'Active (no end date)'
  if (s.status === 'GRACE') return `Locks ${day(s.graceEndsAt)}`
  return 'Locked'
}

export default function Gyms({ plan: initial }: { plan: string }) {
  const [plan, setPlan] = useState<Plan>((PLANS.find(([v]) => v === initial)?.[0] ?? '') as Plan)
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const list = usePages<AdminGym>(['admin', 'gyms'], '/admin/gyms', { q: q.length >= 2 ? q : undefined, subscriptionStatus: plan || undefined })

  return (
    <div>
      <Head title="Gyms" sub="Every gym on CALFIT. Open one to record a payment, extend a trial or suspend it." />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative md:w-80">
          <span className="sr-only">Search gyms</span>
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, city or join code" className={`${fieldClass} pl-11`} />
        </label>
        <Tabs label="Plan" items={PLANS} value={plan} onChange={setPlan} />
      </div>
      {list.error ? <ErrorBox error={list.error} onRetry={list.refetch} /> : list.isPending ? <Skeleton rows={5} /> : list.items.length === 0 ? (
        <Empty icon={Building2} title="No gyms found" text={q ? 'Try another name, city or code.' : 'No gym has this plan right now.'} />
      ) : (
        <>
          <Table label="Gyms">
            <thead><tr><Th>Gym</Th><Th>Owner</Th><Th>Plan</Th><Th>Until</Th><Th>Joined CALFIT</Th></tr></thead>
            <tbody>
              {list.items.map((g) => (
                <Tr key={g.gymId} onClick={() => go(`/admin/gyms/${g.gymId}`)}>
                  <Td><a href={`#/admin/gyms/${g.gymId}`} className="font-bold hover:underline">{g.name}</a><span className="block text-xs text-mute">{[g.city, g.code].filter(Boolean).join(' · ')}</span></Td>
                  <Td>{g.owners.map((o) => o.name ?? 'Owner').join(', ') || '—'}</Td>
                  <Td><span className="flex flex-wrap gap-1"><PlanTag status={g.subscription?.status} />{g.status === 'SUSPENDED' && <Tag tone="danger">Suspended</Tag>}</span></Td>
                  <Td className="text-mute">{until(g)}</Td>
                  <Td className="text-mute">{day(g.createdAt)}</Td>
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
