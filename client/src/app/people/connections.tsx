import { useLocalSearchParams } from 'expo-router'
import { Users } from 'lucide-react-native'
import { useState } from 'react'

import { useConnections } from '@/api/social'
import { Chips } from '@/components/Form'
import { ListScreen } from '@/components/Screen'
import { PersonRow } from '@/features/social/PersonRow'

export default function Connections() {
  const params = useLocalSearchParams<{ id: string; side?: 'followers' | 'following'; name?: string }>()
  const [side, setSide] = useState(params.side ?? 'followers')
  const list = useConnections(params.id, side)
  return (
    <ListScreen
      back title={params.name ?? 'Your people'} list={list} keyOf={(p) => p.userId} row={(p) => <PersonRow person={p} />}
      top={<Chips label="Show" value={side} onChange={setSide} options={[{ value: 'followers', label: 'Followers' }, { value: 'following', label: 'Following' }]} />}
      empty={{ icon: Users, title: side === 'followers' ? 'No followers yet' : 'Not following anyone yet' }}
    />
  )
}
