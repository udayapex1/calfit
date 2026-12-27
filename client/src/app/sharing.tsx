import { ShieldCheck } from 'lucide-react-native'
import { View } from 'react-native'

import { useMe } from '@/api/auth'
import { useBlock, useBlocked, useSetSharing, useSharing } from '@/api/social'
import { CheckRow } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, Row, RowIcon, Section } from '@/components/ui'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const OPTIONS = [
  { key: 'shareAchievements', title: 'Records and badges', text: 'In the feed and on your profile.', adult: false },
  { key: 'shareCheckIns', title: 'Check-ins', text: 'Friends see when you check in, and at which gym. Friends are people who follow you and whom you follow.', adult: true },
  { key: 'isDiscoverable', title: 'Let others find me by name', text: 'Also people outside your gyms. Joining the city board does this too. Your phone number is never shown.', adult: true },
] as const

export default function SharingScreen() {
  const { data: me } = useMe()
  const sharing = useSharing()
  const save = useSetSharing()
  const blocked = useBlocked()
  const block = useBlock(() => toast('Unblocked'))
  return (
    <Screen back title="What you share">
      <Card tone="sky" style={{ gap: 4 }}>
        <Text v="strong">{me?.privacy === 'PRIVATE' ? 'Your profile is private' : 'Your profile is public'}</Text>
        <Text v="small">{me?.privacy === 'PRIVATE' ? 'Only people you accept see your activity, and the leaderboard shows you to nobody else.' : 'People at your gym, and anyone who knows your username, can see your records and follow you. You can make your profile private under Edit profile.'}</Text>
      </Card>
      <Loaded query={sharing} rows={3}>
        {(now) => (
          <Card style={{ gap: 6 }}>
            {OPTIONS.filter((o) => !o.adult || me?.ageGroup === 'ADULT').map((o) => (
              <CheckRow key={o.key} checked={save.isPending && save.variables[o.key] !== undefined ? !!save.variables[o.key] : now[o.key]} onChange={(on) => { if (!save.isPending) save.mutate({ [o.key]: on }) }}>
                <Text v="strong">{o.title}</Text><Text v="small" c={color.mute}>{o.text}</Text>
              </CheckRow>
            ))}
            <Text v="small" c={color.mute}>Your workouts and how much you lift in total are never shown to others.</Text>
          </Card>
        )}
      </Loaded>
      <Section title="Blocked people">
        <Loaded query={blocked} rows={1}>
          {(b) => b.items.length === 0
            ? <Row left={<RowIcon icon={ShieldCheck} />} title="Nobody" sub="You can block someone from their profile" />
            : <View style={{ gap: 8 }}>{b.items.map((p) => (
                <Row key={p.userId} left={<Avatar name={p.name} url={p.avatarUrl} />} title={p.name ?? ''} sub={`@${p.username}`} actions={<Button small variant="light" label="Unblock" busy={block.isPending && block.variables.userId === p.userId} onPress={() => block.mutate({ userId: p.userId, on: false })} />} />
              ))}</View>}
        </Loaded>
      </Section>
    </Screen>
  )
}
