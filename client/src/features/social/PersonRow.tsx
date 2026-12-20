import { router } from 'expo-router'
import { Lock } from 'lucide-react-native'
import type { ReactNode } from 'react'

import type { Person } from '@/api/types'
import { Avatar, Row } from '@/components/ui'
import { relationText } from '@/lib/social'
import { color } from '@/theme'

import { FollowButton } from './FollowButton'

export const openPerson = (id: string) => router.push({ pathname: '/people/[id]', params: { id } })

export function PersonRow({ person, actions }: { person: Person; actions?: ReactNode }) {
  const known = relationText(person.relation)
  return (
    <Row
      left={<Avatar name={person.name} url={person.avatarUrl} />} title={person.relation.isMe ? 'You' : (person.name ?? '')} sub={`@${person.username}${known ? ` · ${known}` : ''}`}
      right={person.isPrivate && !person.relation.isMe ? <Lock size={15} color={color.mute} accessibilityLabel="Private profile" /> : undefined}
      chevron={false} onPress={() => openPerson(person.userId)} actions={actions ?? <FollowButton small person={person} />}
    />
  )
}
