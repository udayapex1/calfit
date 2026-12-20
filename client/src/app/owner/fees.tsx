import { router, useLocalSearchParams } from 'expo-router'
import { Tags, Wallet } from 'lucide-react-native'
import { useEffect, useState } from 'react'

import { useFees } from '@/api/fees'
import { useDashboard } from '@/api/gyms'
import type { FeeStatus } from '@/api/types'
import { Chips } from '@/components/Form'
import { ListScreen } from '@/components/Screen'
import { Avatar, Button, Row, Split, Stat } from '@/components/ui'
import { FeeTag } from '@/features/fees/common'
import { AccessBanner } from '@/features/gym/Access'
import { formatDay } from '@/lib/dates'
import { rupees } from '@/lib/format'
import { useGymId } from '@/state/current'

type Filter = 'ALL' | FeeStatus
const FILTERS: { value: Filter; label: string }[] = [{ value: 'OVERDUE', label: 'Overdue' }, { value: 'PENDING', label: 'Due' }, { value: 'PARTIAL', label: 'Part paid' }, { value: 'PAID', label: 'Paid' }, { value: 'WAIVED', label: 'Waived' }, { value: 'ALL', label: 'All' }]

export default function Fees() {
  const gymId = useGymId()
  const { status } = useLocalSearchParams<{ status?: string }>()
  const [filter, setFilter] = useState<Filter>('OVERDUE')
  useEffect(() => { const f = FILTERS.find((x) => x.value === status); if (f) setFilter(f.value) }, [status])
  const list = useFees(gymId, { status: filter === 'ALL' ? undefined : filter })
  const { data: d } = useDashboard(gymId)
  return (
    <ListScreen
      title="Fees" list={list} keyOf={(f) => f.feeId}
      top={<>
        <AccessBanner />
        {d && <Split><Stat tone="mint" value={rupees(d.fees.collectedThisMonth)} label="Collected this month" /><Stat tone={d.fees.overdue.count ? 'danger' : 'white'} value={rupees(d.fees.overdue.outstanding)} label="Overdue" /></Split>}
        <Button small variant="light" icon={Tags} label="Fee plans and prices" onPress={() => router.push('/fees/plans')} />
        <Chips label="Status" value={filter} onChange={setFilter} options={FILTERS} />
      </>}
      empty={filter === 'OVERDUE' ? { icon: Wallet, tone: 'mint', title: 'Nothing overdue', text: 'Everyone has paid on time.' } : { icon: Wallet, title: 'No fees here', text: 'Open a member and add a fee.' }}
      row={(f) => <Row left={<Avatar name={f.member.name} url={f.member.avatarUrl} />} title={f.member.name ?? 'Member'} sub={`${f.balance > 0 ? `${rupees(f.balance)} to pay` : rupees(f.amount)} · due ${formatDay(f.dueDate)}\n${f.plan?.name ?? 'Fee'}`} right={<FeeTag status={f.status} />} chevron={false} onPress={() => router.push({ pathname: '/fees/[id]', params: { id: f.feeId } })} />}
    />
  )
}
