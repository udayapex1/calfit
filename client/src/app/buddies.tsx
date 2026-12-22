import { CameraView, useCameraPermissions } from 'expo-camera'
import { router, useLocalSearchParams } from 'expo-router'
import { Check, Flame, Hash, QrCode, RefreshCw, ScanLine, UserPlus, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import { errorText } from '@/api/errors'
import { useAnswerBuddy, useBuddies, useCancelBuddyInvite, useEndBuddy, useJoinCode, useNewCode } from '@/api/together'
import type { Buddy, BuddyCode } from '@/api/types'
import { Field } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Confirm, Sheet } from '@/components/Sheet'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, Row, Section, Tag } from '@/components/ui'
import { firstName, plural } from '@/lib/format'
import { buddyCodeFrom, buddyLine, buddyLink } from '@/lib/together'
import { toast } from '@/state/toast'
import { color, space } from '@/theme'

export default function Buddies() {
  const params = useLocalSearchParams<{ code?: string }>()
  const query = useBuddies()
  const [sheet, setSheet] = useState<'mine' | 'enter' | null>(null)
  const [ending, setEnding] = useState<Buddy | null>(null)
  const answer = useAnswerBuddy((accept) => toast(accept ? 'Streak together started' : 'Invite declined'))
  const cancel = useCancelBuddyInvite()
  const end = useEndBuddy(() => { setEnding(null); toast('Streak together ended') })
  // Opened from a scanned QR code or a link.
  useEffect(() => { if (params.code) setSheet('enter') }, [params.code])
  return (
    <Screen back title="Streaks together" sub="Check in on the same day as a friend to grow a streak together." refreshing={query.isRefetching} onRefresh={query.refetch}>
      <View style={st.actions}>
        <Button label="My code" icon={QrCode} style={{ flex: 1 }} onPress={() => setSheet('mine')} />
        <Button label="Enter a code" icon={Hash} variant="light" style={{ flex: 1 }} onPress={() => setSheet('enter')} />
      </View>
      <Loaded query={query} rows={3} height={96}>
        {(d) => <>
          {d.incoming.length > 0 && (
            <Section title="Invites">
              {d.incoming.map((i) => (
                <Row key={i.inviteId} tone="lemon" left={<Avatar name={i.person.name} url={i.person.avatarUrl} size={40} />} title={`${firstName(i.person.name)} wants a streak with you`} sub={`@${i.person.username}`}
                  actions={<>
                    <Button small label="Accept" icon={Check} busy={answer.isPending && answer.variables.inviteId === i.inviteId && answer.variables.accept} disabled={answer.isPending} onPress={() => answer.mutate({ inviteId: i.inviteId, accept: true })} />
                    <Button small variant="light" label="Decline" disabled={answer.isPending} onPress={() => answer.mutate({ inviteId: i.inviteId, accept: false })} />
                  </>} />
              ))}
            </Section>
          )}
          {d.items.length > 0
            ? <View style={{ gap: space.s }}>{d.items.map((b) => <BuddyCard key={b.buddyId} b={b} onEnd={() => setEnding(b)} />)}</View>
            : <Empty icon={Flame} tone="sun" title="No streaks together yet" text="Show your code to a friend, or open a friend's profile and tap Start a streak together." />}
          {d.outgoing.length > 0 && (
            <Section title="Sent">
              {d.outgoing.map((i) => (
                <Row key={i.inviteId} left={<Avatar name={i.person.name} url={i.person.avatarUrl} size={40} />} title={i.person.name ?? `@${i.person.username}`} sub="Waiting for an answer"
                  actions={<Button small variant="light" label="Cancel" busy={cancel.isPending && cancel.variables === i.inviteId} onPress={() => cancel.mutate(i.inviteId)} />} />
              ))}
            </Section>
          )}
        </>}
      </Loaded>
      <MyCode open={sheet === 'mine'} onClose={() => setSheet(null)} code={query.data?.code ?? null} />
      <EnterCode open={sheet === 'enter'} onClose={() => { setSheet(null); if (params.code) router.setParams({ code: undefined }) }} initial={params.code} />
      <Confirm open={!!ending} onClose={() => setEnding(null)} title={`End your streak with ${firstName(ending?.partner.name ?? null)}?`} text="Your days together are gone for good. You can start a new streak together later." action="End streak" danger busy={end.isPending} onConfirm={() => ending && end.mutate(ending.buddyId)} />
    </Screen>
  )
}

function BuddyCard({ b, onEnd }: { b: Buddy; onEnd: () => void }) {
  const name = firstName(b.partner.name)
  const hot = b.endsToday && !b.meToday
  return (
    <Card tone={hot ? 'sun' : 'white'} onPress={() => router.push({ pathname: '/people/[id]', params: { id: b.partner.userId } })} label={`${b.partner.name}, ${plural(b.current, 'day')} together`} style={{ gap: 12 }}>
      <View style={st.who}>
        <View>
          <Avatar name={b.partner.name} url={b.partner.avatarUrl} size={52} />
          <View style={[st.dot, { backgroundColor: b.partnerToday ? color.mint : color.line }]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text v="strong" numberOfLines={1}>{b.partner.name}</Text>
          <Text v="small" c={hot ? color.inkSoft : color.mute}>{buddyLine(b, name)}</Text>
        </View>
        <View style={st.count}>
          <Text v="title" num>{b.current}</Text>
          <Flame size={22} color={b.current > 0 ? '#F07A2A' : color.mute} fill={b.current > 0 ? '#FFBD59' : 'none'} />
        </View>
      </View>
      <View style={st.foot}>
        <Today label="You" done={b.meToday} />
        <Today label={name} done={b.partnerToday} />
        <View style={{ flex: 1 }} />
        {b.longest > b.current && <Tag label={`Best ${b.longest}`} />}
        <Pressable accessibilityRole="button" accessibilityLabel={`End streak with ${b.partner.name}`} hitSlop={10} onPress={onEnd}><X size={18} color={color.mute} /></Pressable>
      </View>
    </Card>
  )
}

const Today = ({ label, done }: { label: string; done: boolean }) => (
  <View style={[st.today, done && { backgroundColor: color.mint }]} accessible accessibilityLabel={`${label}: ${done ? 'checked in today' : 'not yet today'}`}>
    {done ? <Check size={14} color={color.ink} strokeWidth={3} /> : <View style={st.empty} />}
    <Text v="tiny" numberOfLines={1}>{label}</Text>
  </View>
)

function MyCode({ open, onClose, code }: { open: boolean; onClose: () => void; code: BuddyCode | null }) {
  const make = useNewCode()
  const shown = make.data ?? code
  // A code is made the first time it is needed.
  useEffect(() => { if (open && !code && !make.isPending && !make.data) make.mutate() }, [open, code])
  return (
    <Sheet open={open} onClose={onClose} title="My code">
      <Text c={color.mute}>Your friend opens Streaks together, taps Enter a code, and types or scans this. It works once, for 24 hours.</Text>
      <View style={st.codeBox}>
        {shown ? <>
          <View accessible accessibilityRole="image" accessibilityLabel="QR code of your code"><QRCode value={buddyLink(shown.code)} size={180} color={color.ink} backgroundColor={color.white} ecl="M" quietZone={8} /></View>
          <Text v="display" num selectable accessibilityLabel={`Code ${shown.code.split('').join(' ')}`} style={{ letterSpacing: 8 }}>{shown.code.slice(0, 3)} {shown.code.slice(3)}</Text>
        </> : <Text c={color.mute}>{make.isError ? errorText(make.error) : 'Making your code…'}</Text>}
      </View>
      <Button variant="light" icon={RefreshCw} label="New code" busy={make.isPending} onPress={() => make.mutate()} />
    </Sheet>
  )
}

function EnterCode({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: string }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [scan, setScan] = useState(false)
  const [camera, askCamera] = useCameraPermissions()
  const join = useJoinCode({
    onDone: (b) => { onClose(); setText(''); toast(`Streak together with ${firstName(b.partner.name)} started`) },
    onFail: (e) => { setError(errorText(e)); return true },
  })
  useEffect(() => { if (open) { setText(initial ?? ''); setError(undefined); setScan(false) } }, [open, initial])
  const submit = (value = text) => {
    const code = buddyCodeFrom(value)
    if (!code) return setError('Enter the 6-digit code')
    setError(undefined)
    join.mutate(code)
  }
  const startScan = async () => {
    const ok = camera?.granted || (await askCamera()).granted
    if (ok) setScan(true)
    else setError('Allow the camera in your phone settings to scan, or type the code.')
  }
  return (
    <Sheet open={open} onClose={onClose} title="Enter a code">
      {scan
        ? <View style={st.scanner}>
            <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={join.isPending ? undefined : ({ data }) => { const code = buddyCodeFrom(data); if (code) { setScan(false); setText(code); submit(code) } }} />
            <View style={st.frame} pointerEvents="none" />
          </View>
        : <Field label="Your friend's code" value={text} onChangeText={(t) => { setText(t); setError(undefined) }} placeholder="123 456" keyboardType="number-pad" maxLength={7} autoFocus={!initial} error={error} onSubmitEditing={() => submit()} textContentType="oneTimeCode" />}
      <Button label="Start streak together" icon={UserPlus} busy={join.isPending} onPress={() => submit()} />
      <Button variant="light" icon={scan ? Hash : ScanLine} label={scan ? 'Type the code' : 'Scan QR code'} onPress={() => (scan ? setScan(false) : void startScan())} />
    </Sheet>
  )
}

const st = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.s },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { position: 'absolute', right: -1, bottom: -1, width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: color.white },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  today: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: color.inkWash, maxWidth: 130 },
  empty: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: color.mute },
  codeBox: { alignItems: 'center', gap: space.m, paddingVertical: space.m },
  scanner: { height: 280, borderRadius: 24, overflow: 'hidden', backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 190, height: 190, borderRadius: 24, borderWidth: 3, borderColor: color.white },
})
