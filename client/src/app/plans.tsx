import { ClipboardList } from 'lucide-react-native'
import { useState } from 'react'

import { useMyPlans } from '@/api/training'
import { Chips } from '@/components/Form'
import { ListScreen } from '@/components/Screen'
import { PlanCard } from '@/features/training/PlanCard'

export default function Plans() {
  const [status, setStatus] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE')
  const list = useMyPlans(status)
  return (
    <ListScreen
      back title="Your plans" gap={12} list={list} keyOf={(p) => p.assignmentId} row={(p) => <PlanCard plan={p} />}
      top={<Chips label="Show" value={status} onChange={setStatus} options={[{ value: 'ACTIVE', label: 'Current' }, { value: 'ARCHIVED', label: 'Past' }]} />}
      empty={status === 'ACTIVE' ? { icon: ClipboardList, title: 'No plan yet', text: 'When your trainer sends a workout or diet plan, it shows up here.' } : { icon: ClipboardList, title: 'No past plans', text: 'Plans move here when a newer one replaces them.' }}
    />
  )
}
