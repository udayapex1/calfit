import { router } from 'expo-router'
import { BellOff, BellRing, Send, Users } from 'lucide-react-native'
import { useState } from 'react'

import { useMe } from '@/api/auth'
import { useNotificationSettings, useSetNotifications, useTestPush } from '@/api/notices'
import type { NotificationSettings, PushTest } from '@/api/types'
import { CheckRow } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon } from '@/components/ui'
import { PUSH_TEXT, usePushState } from '@/features/account/usePushState'
import { color } from '@/theme'

type Option = { key: keyof NotificationSettings; title: string; text: string }
const PHONE: Option[] = [
  { key: 'pushFriends', title: 'Friends', text: 'Followers, likes, comments, cheers, messages, your circle and challenges.' },
  { key: 'pushGym', title: 'Gym', text: 'Notices, plans and join requests.' },
  { key: 'pushFees', title: 'Fees', text: 'Reminders and receipts.' },
  { key: 'pushReminders', title: 'Streak and badges', text: 'A nudge before your streak, or a streak together, ends.' },
  { key: 'quietHours', title: 'Quiet hours', text: 'No sound or pop-up from 10 pm to 8 am. They wait in your notifications.' },
]
const EMAIL: Option[] = [
  { key: 'emailFees', title: 'Fees', text: 'When a fee is due, and a receipt when you pay.' },
  { key: 'emailGym', title: 'Gym', text: 'When you are approved, and pinned notices.' },
  { key: 'emailFriends', title: 'Friends', text: 'New followers, streak invites and challenges.' },
  { key: 'emailStreaks', title: 'Streak warnings', text: 'When a streak of 7 days or more ends tonight.' },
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
          <Row left={<RowIcon icon={Users} />} title="Notify me from" sub="Everyone you follow, only the ones you choose, or no one" onPress={() => router.push('/alerts')} />
          {list('By email', EMAIL, now, me?.email ? `Sent to ${me.email}` : 'Your account has no email address, so none are sent.')}
        </>}
      </Loaded>
      <TestCard on={push === 'on'} />
    </Screen>
  )
}

/** Why a notification did or did not reach this phone, from the server's own try. */
function testText(r: PushTest, on: boolean): { title: string; text: string; ok: boolean } {
  switch (r.result) {
    case 'SENT': return { ok: true, title: 'Sent', text: 'It should be on your phone now. If not, check that CALFIT may show notifications, and that battery saver does not block it.' }
    case 'NO_DEVICE': return { ok: false, title: 'This phone is not registered', text: on ? 'Close the app fully and open it again, then try once more.' : 'Turn on notifications above first. Expo Go cannot get them: use the CALFIT app.' }
    case 'NOT_CONFIGURED': return { ok: false, title: 'Not set up on the server', text: 'The server cannot send notifications yet. This is on our side.' }
    case 'FAILED': return { ok: false, title: 'Could not deliver', text: r.error === 'InvalidCredentials' ? 'The app\'s push key is missing on our side (code InvalidCredentials).' : r.error === 'DeviceNotRegistered' ? 'This phone\'s registration is old. Close the app fully and open it again.' : `Delivery failed${r.error ? ` (code ${r.error})` : ''}.` }
  }
}

function TestCard({ on }: { on: boolean }) {
  const [result, setResult] = useState<PushTest | null>(null)
  const test = useTestPush(setResult)
  const shown = result && testText(result, on)
  return (
    <Card style={{ gap: 10 }}>
      <Text v="heading">Not getting notifications?</Text>
      <Text v="small" c={color.mute}>Send one to this phone and see what happens.</Text>
      {shown && <Row tone={shown.ok ? 'mint' : 'lemon'} title={shown.title} sub={shown.text} />}
      <Button variant="light" icon={Send} label="Send a test notification" busy={test.isPending} onPress={() => { setResult(null); test.mutate() }} />
    </Card>
  )
}
