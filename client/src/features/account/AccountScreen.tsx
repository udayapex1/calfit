import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import { Award, Compass, Eye, Bell, BellOff, Building2, Dumbbell, MapPin, MessageCircle, Smartphone, UserPen, Wallet } from 'lucide-react-native'
import { useCallback, useEffect, useState } from 'react'
import { AppState, View } from 'react-native'

import { useMe } from '@/api/auth'
import { errorText } from '@/api/errors'
import { useWhatsappConsent } from '@/api/gyms'
import { Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, Row, RowIcon, Section, Tag } from '@/components/ui'
import { formatPhone } from '@/lib/format'
import { ROLE_NAME, useCurrent } from '@/state/current'
import { toast, toastError } from '@/state/toast'
import { color } from '@/theme'

import { DeleteAccountButton } from './DeleteAccount'
import { pushState, startPush, type PushState } from './push'
import { SignOutButton } from './SignOutButton'

const PUSH_TEXT: Record<PushState, string> = { on: 'On for this phone', off: 'Off. Tap to turn on', blocked: 'Blocked in the phone settings. Tap to open them', unavailable: 'Not available in this version of the app' }

export function AccountScreen({ back }: { back?: boolean }) {
  const { data: me } = useMe()
  const current = useCurrent()
  const member = current?.role === 'MEMBER'
  const [push, setPush] = useState<PushState | null>(null)
  const [consent, setConsent] = useState(false)
  const look = useCallback(() => { pushState().then(setPush, () => setPush('unavailable')) }, [])
  useEffect(() => {
    look()
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look() })
    return () => sub.remove()
  }, [look])
  const save = useWhatsappConsent(current?.gymId ?? '', (on) => { setConsent(false); toast(on ? 'WhatsApp reminders are on' : 'WhatsApp reminders are off') })
  const pressPush = () => {
    if (push === 'off') startPush(true).then(setPush, (e: unknown) => toastError(errorText(e)))
    if (push === 'blocked') void Linking.openSettings()
  }
  if (!me) return null
  return (
    <Screen back={back} title={back ? 'Account' : 'You'}>
      <Card tone="lav" style={{ gap: 12, borderRadius: 32 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Avatar name={me.name} url={me.avatarUrl} size={64} ring />
          <View style={{ flex: 1 }}><Text v="heading">{me.name}</Text><Text v="small" c={color.inkSoft}>@{me.username}{me.phone ? ` · ${formatPhone(me.phone)}` : ''}</Text></View>
        </View>
        {!!me.bio && <Text>{me.bio}</Text>}
        <Tag label={me.privacy === 'PRIVATE' ? 'Private profile' : 'Public profile'} />
      </Card>
      <Section title="Account">
        <Row left={<RowIcon icon={UserPen} />} title="Edit profile" onPress={() => router.push('/edit-profile')} />
        {!me.phone && me.smsAvailable && <Row left={<RowIcon icon={Smartphone} />} title="Add your mobile number" sub="Optional. Gyms that added you by number can then find you" onPress={() => router.push('/verify-phone')} />}
        <Row left={<RowIcon icon={Building2} />} title="Gyms and roles" sub={current ? `${current.gymName} · ${ROLE_NAME[current.role]}` : undefined} onPress={() => router.push('/gyms')} />
        {current && current.role !== 'OWNER' && <Row left={<RowIcon icon={MapPin} />} title={`About ${current.gymName}`} sub="Address, opening hours and holidays" onPress={() => router.push('/gym/info')} />}
        {!member && <Row left={<RowIcon icon={Award} />} title="Your streak and badges" onPress={() => router.push('/streak')} />}
        {!member && <Row left={<RowIcon icon={Dumbbell} />} title="Your training" sub="Workouts, records and leaderboard" onPress={() => router.push('/profile')} />}
        {!member && <Row left={<RowIcon icon={Compass} />} title="Friends" sub="Find people and see their activity" onPress={() => router.push('/explore')} />}
        <Row left={<RowIcon icon={Eye} />} title="What you share" sub="Activity, check-ins, search and blocked people" onPress={() => router.push('/sharing')} />
        {push && <Row left={<RowIcon icon={push === 'on' ? Bell : BellOff} />} title="Notifications" sub={PUSH_TEXT[push]} chevron={push === 'off' || push === 'blocked'} onPress={push === 'off' || push === 'blocked' ? pressPush : undefined} />}
      </Section>
      {member && (
        <Section title={current.gymName}>
          <Row left={<RowIcon icon={Wallet} />} title="Your fees" sub="What you owe and every receipt" onPress={() => router.push('/my-fees')} />
          <Row left={<RowIcon icon={MessageCircle} />} title="WhatsApp fee reminders" sub="Allow or stop them for this gym" onPress={() => setConsent(true)} />
        </Section>
      )}
      <View style={{ gap: 8 }}><SignOutButton /><SignOutButton everywhere /><DeleteAccountButton me={me} /></View>
      {/* The API saves this answer but does not send it back to members, so the sheet asks instead of showing a switch. */}
      <Sheet open={consent} onClose={() => setConsent(false)} title="WhatsApp fee reminders">
        <Text c={color.mute}>May {current?.gymName} send you fee reminders on WhatsApp? People added by the gym start without them.</Text>
        <View style={{ gap: 8 }}>
          <Button label="Yes, remind me" busy={save.isPending && save.variables === true} disabled={save.isPending} onPress={() => save.mutate(true)} />
          <Button label="No reminders" variant="light" busy={save.isPending && save.variables === false} disabled={save.isPending} onPress={() => save.mutate(false)} />
        </View>
      </Sheet>
    </Screen>
  )
}
