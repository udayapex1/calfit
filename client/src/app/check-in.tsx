import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { Camera, Flashlight, MapPin, MapPinOff, Settings, X } from 'lucide-react-native'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMe } from '@/api/auth'
import type { Me } from '@/api/types'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, RowIcon } from '@/components/ui'
import { Done } from '@/features/check-in/Done'
import { useCheckIn } from '@/features/check-in/useCheckIn'
import { useLocationFix } from '@/features/check-in/useLocationFix'
import { MAX_ACCURACY_M } from '@/lib/check-in'
import { color, MAX_WIDTH, radius, space } from '@/theme'

export default function CheckIn() {
  const { data: me } = useMe()
  return me ? <Flow me={me} /> : null
}

function Flow({ me }: { me: Me }) {
  const { gym, t } = useLocalSearchParams<{ gym?: string; t?: string }>()
  const [camera, askCamera, recheckCamera] = useCameraPermissions()
  const location = useLocationFix()
  const { phase, scanned, retry, rescan } = useCheckIn(me, location.waitForFix)

  // Permissions and location can change in the system settings.
  const { recheck } = location
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { void recheck(); void recheckCamera() } })
    return () => sub.remove()
  }, [recheck, recheckCamera])

  // Opened by the phone's own camera app: the code is already in the link.
  const linked = !!gym && !!t
  const used = useRef(false)
  useEffect(() => {
    if (!linked || used.current || location.state !== 'ready') return
    used.current = true
    scanned(`calfit://check-in?gym=${encodeURIComponent(gym)}&t=${encodeURIComponent(t)}`)
  }, [linked, gym, t, location.state, scanned])

  if (phase.name === 'done') return <Done streak={phase.result.streak} newBadges={phase.result.newBadges} checkIn={phase.result.checkIn} />
  if (phase.name === 'already') return <Done streak={phase.streak} newBadges={[]} />

  if (location.state !== 'ready') {
    if (location.state === 'checking') return <Screen back><ActivityIndicator color={color.ink} /></Screen>
    const look = {
      ask: { title: 'Show that you are at the gym', text: 'A check-in compares your location with the gym, once. It is not stored and not followed.', action: 'Allow location', run: location.request },
      blocked: { title: 'Location is off for CALFIT', text: 'Open the settings, choose Permissions, then Location, and allow it while using the app.', action: 'Open settings', run: Linking.openSettings },
      approximate: { title: 'Turn on precise location', text: `Your phone only shares an approximate area. A check-in needs a position within ${MAX_ACCURACY_M} m.`, action: 'Open settings', run: Linking.openSettings },
      'services-off': { title: 'Location is switched off', text: 'Switch on location in the quick settings of your phone, then try again.', action: 'Try again', run: location.recheck },
    }[location.state]
    return <Ask icon={location.state === 'ask' ? MapPin : MapPinOff} title={look.title} text={look.text} action={look.action} onPress={() => void look.run()} />
  }
  if (!linked && phase.name === 'scan' && !camera?.granted) {
    if (!camera) return <Screen back><ActivityIndicator color={color.ink} /></Screen>
    return camera.canAskAgain
      ? <Ask icon={Camera} title="Scan the front desk code" text="CALFIT needs the camera only to read the check-in code." action="Allow camera" onPress={() => void askCamera()} />
      : <Ask icon={Settings} title="The camera is off for CALFIT" text="Open the settings and allow the camera. You can also ask the front desk to mark you present." action="Open settings" onPress={() => void Linking.openSettings()} />
  }

  const signal = location.accuracyM === null ? 'Finding your location' : `Location within ${Math.round(location.accuracyM)} m`
  if (phase.name === 'scan') return <Scanner onScan={scanned} warning={phase.warning} signal={signal} good={location.accuracyM !== null && location.accuracyM <= MAX_ACCURACY_M} />

  if (phase.name === 'locating' || phase.name === 'sending') {
    return (
      <Message>
        <ActivityIndicator size="large" color={color.ink} />
        <Text v="title" center accessibilityLiveRegion="polite">{phase.name === 'sending' ? 'Checking you in' : 'Getting your location'}</Text>
        <Text center c={color.mute}>{phase.name === 'sending' ? 'Almost there.' : `${signal}. This can take a few seconds indoors.`}</Text>
      </Message>
    )
  }
  if (phase.name === 'weak-gps') {
    return (
      <Message footer={<><Button label="Try again" onPress={retry} /><Button label="Scan again" variant="light" onPress={rescan} /></>}>
        <RowIcon icon={MapPinOff} tone="sun" />
        <Text v="title" center>Weak location signal</Text>
        <Text center c={color.mute}>{location.accuracyM === null ? 'Your phone has no position yet.' : `Your phone only knows its position within ${Math.round(location.accuracyM)} m.`} A check-in needs {MAX_ACCURACY_M} m or better.</Text>
        <Card style={{ alignSelf: 'stretch', gap: 6 }}>
          <Text v="label">What helps</Text>
          <Text v="small">1. Step near the entrance or a window.</Text>
          <Text v="small">2. Switch on Wi-Fi. You do not need to connect.</Text>
          <Text v="small">3. Still stuck? The front desk can mark you present, and your streak counts the same.</Text>
        </Card>
      </Message>
    )
  }
  const action = { scan: { label: 'Scan again', run: rescan }, retry: { label: 'Try again', run: retry }, join: { label: 'Join a gym', run: () => router.replace('/join') }, close: { label: 'Close', run: goBack } }[phase.fix]
  return (
    <Message footer={<><Button label={action.label} onPress={action.run} />{phase.fix !== 'close' && <Button label="Close" variant="light" onPress={goBack} />}</>}>
      <RowIcon icon={MapPinOff} tone="danger" />
      <Text v="title" center>{phase.title}</Text>
      <Text center c={color.mute} accessibilityLiveRegion="polite">{phase.text}</Text>
    </Message>
  )
}

const Message = ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => (
  <Screen back footer={footer}><View style={s.message}>{children}</View></Screen>
)
const Ask = ({ icon, title, text, action, onPress }: { icon: typeof Camera; title: string; text: string; action: string; onPress: () => void }) => (
  <Message footer={<Button label={action} onPress={onPress} />}>
    <RowIcon icon={icon} tone="lav" /><Text v="title" center>{title}</Text><Text center c={color.mute}>{text}</Text>
  </Message>
)

function Scanner({ onScan, warning, signal, good }: { onScan: (data: string) => void; warning?: string; signal: string; good: boolean }) {
  const { top, bottom } = useSafeAreaInsets()
  const [torch, setTorch] = useState(false)
  const [broken, setBroken] = useState(false)
  return (
    <View style={s.scanner}>
      {!broken && <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => onScan(data)} onMountError={() => setBroken(true)} />}
      <View style={[s.bar, { paddingTop: top + space.m }]}>
        <IconButton icon={X} label="Close" onPress={goBack} />
        <IconButton icon={Flashlight} label="Torch" tone={torch ? 'light' : 'ink'} selected={torch} onPress={() => setTorch(!torch)} />
      </View>
      <View style={s.frameWrap} pointerEvents="none"><View style={s.frame} /></View>
      <View style={[s.panel, { paddingBottom: bottom + space.xl }]}>
        <Text v="heading">{broken ? 'The camera could not start' : 'Scan the front desk code'}</Text>
        <Text c={color.mute} accessibilityLiveRegion="polite">{broken ? 'Close other apps that use the camera and open this screen again.' : warning ?? 'Hold your phone in front of the code on the gym screen.'}</Text>
        <View style={s.signal}><View style={[s.dot, { backgroundColor: good ? color.mint : color.sun }]} /><Text v="small" num>{signal}</Text></View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  message: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.l, paddingHorizontal: space.s },
  scanner: { flex: 1, backgroundColor: color.ink },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.l },
  frameWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
  frame: { width: '100%', maxWidth: 270, aspectRatio: 1, borderRadius: radius.section, borderWidth: 4, borderColor: color.lemon },
  panel: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 6, backgroundColor: color.app, borderTopLeftRadius: radius.section, borderTopRightRadius: radius.section, padding: space.xl },
  signal: { flexDirection: 'row', alignItems: 'center', gap: space.s, marginTop: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: color.inkSoft },
})
