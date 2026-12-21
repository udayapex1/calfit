import { BellOff, BellRing } from 'lucide-react-native'

import { useMe } from '@/api/auth'
import { useNotificationSettings, useSetNotifications } from '@/api/notices'
import type { NotificationSettings } from '@/api/types'
import { CheckRow } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon } from '@/components/ui'
import { PUSH_TEXT, usePushState } from '@/features/account/usePushState'
import { color } from '@/theme'

type Option = { key: keyof NotificationSettings; title: string; text: string }
const PHONE: Option[] = [
  { key: 'pushFriends', title: 'Friends', text: 'Followers, likes, comments, cheers and new records. Without a sound from 10 pm to 8 am.' },
  { key: 'pushGym', title: 'Gym', text: 'Notices, plans and join requests.' },
  { key: 'pushFees', title: 'Fees', text: 'Reminders and receipts.' },
  { key: 'pushReminders', title: 'Streak and badges', text: 'A nudge before your streak ends.' },
]
const EMAIL: Option[] = [
  { key: 'emailFees', title: 'Fees', text: 'When a fee is due, and a receipt when you pay.' },
  { key: 'emailGym', title: 'Gym', text: 'When you are approved, and pinned notices.' },
  { key: 'emailFriends', title: 'New followers', text: 'One email a day at most.' },
]

export default function NotificationSettingsScreen() {
  const { data: me } = useMe()
  const { push, turnOn } = usePushState()
  const query = useNotificationSettings()
  const save = useSetNotifications()
  const list = (title: string, options: Option[], now: NotificationSettings, note?: string) => (
    <Card style={{ gap: 6 }}>
      <Text v="heading">{title}</Text>
      {!!note && <Text v="small" c={color.mute}>{note}</Text>}
      {options.map((o) => (
        <CheckRow key={o.key} checked={save.isPending ? (save.variables[o.key] ?? now[o.key]) : now[o.key]} onChange={(on) => { if (!save.isPending) save.mutate({ [o.key]: on }) }}>
          <Text v="strong">{o.title}</Text><Text v="small" c={color.mute}>{o.text}</Text>
        </CheckRow>
      ))}
    </Card>
  )
  return (
    <Screen back title="Notifications" sub="Everything also stays in the list in the app.">
      {push && <Row tone={push === 'on' ? 'mint' : 'lemon'} left={<RowIcon icon={push === 'on' ? BellRing : BellOff} tone="white" />} title={PUSH_TEXT[push]} actions={turnOn && <Button small label={push === 'off' ? 'Turn on' : 'Open settings'} onPress={turnOn} />} />}
      <Loaded query={query} rows={5}>
        {(now) => <>
          {list('On your phone', PHONE, now)}
          {list('By email', EMAIL, now, me?.email ? `Sent to ${me.email}` : 'Your account has no email address, so none are sent.')}
        </>}
      </Loaded>
    </Screen>
  )
}
