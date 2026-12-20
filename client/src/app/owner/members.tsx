import { router } from 'expo-router'
import { FileUp, UserPlus, Users } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useMembers, useMemberSummary } from '@/api/members'
import { Chips } from '@/components/Form'
import { ListScreen } from '@/components/Screen'
import { Button } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { MemberRow, SearchField, useDebounced } from '@/features/members/common'
import { useGymId } from '@/state/current'

type Filter = 'ALL' | 'ACTIVE' | 'INVITED' | 'REMOVED'

export default function Members() {
  const gymId = useGymId()
  const [text, setText] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [sort, setSort] = useState<'name' | 'joinDate'>('name')
  const q = useDebounced(text.trim())
  const list = useMembers(gymId, { q: q || undefined, status: filter === 'ALL' ? undefined : filter, sort })
  const { data: n } = useMemberSummary(gymId)
  const count = (label: string, x?: number) => (x === undefined ? label : `${label} ${x}`)
  return (
    <ListScreen
      bounce title="Members" list={list} keyOf={(m) => m.memberId}
      top={<>
        <AccessBanner />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <WriteButton small label="Add member" icon={UserPlus} style={{ flex: 1 }} onPress={() => router.push('/members/add')} />
          <Button small variant="light" label="Import CSV" icon={FileUp} style={{ flex: 1 }} onPress={() => router.push('/members/import')} />
        </View>
        <SearchField value={text} onChange={setText} />
        <Chips label="Status" value={filter} onChange={setFilter} options={[{ value: 'ALL', label: count('All', n && n.active + n.invited) }, { value: 'ACTIVE', label: count('Active', n?.active) }, { value: 'INVITED', label: count('Invited', n?.invited) }, { value: 'REMOVED', label: count('Removed', n?.removed) }]} />
        <Chips label="Order" value={sort} onChange={setSort} options={[{ value: 'name', label: 'By name' }, { value: 'joinDate', label: 'Newest first' }]} />
      </>}
      empty={q ? { icon: Users, title: 'Nobody found', text: `No member matches "${q}".` } : filter === 'ALL' ? { icon: Users, title: 'No members yet', text: 'Add people one by one, import a CSV file, or share your gym code.', action: { label: 'Add member', onPress: () => router.push('/members/add') } } : { icon: Users, title: 'Nobody here' }}
      row={(m) => <MemberRow member={m} onPress={() => router.push({ pathname: '/members/[id]', params: { id: m.memberId } })} />}
    />
  )
}
