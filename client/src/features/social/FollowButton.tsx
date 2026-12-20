import { useState } from 'react'

import { useFollow } from '@/api/social'
import type { Person } from '@/api/types'
import { Confirm } from '@/components/Sheet'
import { Button } from '@/components/ui'
import { followLabel } from '@/lib/social'

/** Follows with one tap. Ending it asks first: a private profile has to say yes again. */
export function FollowButton({ person, small }: { person: Person; small?: boolean }) {
  const [ending, setEnding] = useState(false)
  const follow = useFollow(() => setEnding(false))
  const { relation, userId, name } = person
  if (relation.isMe) return null
  const on = relation.follow !== 'NONE'
  return <>
    <Button
      small={small} variant={on ? 'soft' : 'ink'} label={followLabel(person)} busy={follow.isPending && !ending} hint={name ?? undefined}
      onPress={() => (on ? setEnding(true) : follow.mutate({ userId, on: true }))}
    />
    <Confirm
      open={ending} onClose={() => setEnding(false)} busy={follow.isPending} danger
      title={relation.follow === 'REQUESTED' ? 'Take back your request?' : `Stop following ${name}?`}
      text={relation.follow === 'REQUESTED' ? `${name} has not answered yet.` : person.isPrivate ? 'This profile is private. To follow again you have to ask again.' : 'Their activity leaves your feed. They are not told.'}
      action={relation.follow === 'REQUESTED' ? 'Take back' : 'Stop following'} onConfirm={() => follow.mutate({ userId, on: false })}
    />
  </>
}
