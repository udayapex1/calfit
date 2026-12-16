import { useKeepAwake } from 'expo-keep-awake'
import { X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useCheckInQr } from '@/api/check-ins'
import { errorText } from '@/api/errors'
import { useGym } from '@/api/gyms'
import { Logo } from '@/components/Brand'
import { goBack } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, IconButton } from '@/components/ui'
import { useGymId } from '@/state/current'
import { color, radius, space } from '@/theme'

/** The front desk screen. Stays awake and changes the code every minute. */
export default function GymQr() {
  useKeepAwake()
  const gymId = useGymId()
  const { data: gym } = useGym(gymId)
  const { data: qr, dataUpdatedAt, error, refetch, isFetching } = useCheckInQr(gymId)
  const { top, bottom } = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  // Counted from the moment the code arrived, so a wrong clock on this phone does not matter.
  const age = (now - dataUpdatedAt) / 1000
  const left = qr ? Math.max(0, Math.ceil(qr.refreshAfterSeconds - age)) : 0
  // The server accepts a code for 60 more seconds after its window. Then showing it would only fail.
  const usable = !!qr && age < qr.refreshAfterSeconds + 55
  const size = Math.min(width - 96, height * 0.46, 420)
  return (
    <View style={[s.page, { paddingTop: top + space.m, paddingBottom: bottom + space.l }]}>
      <View style={s.bar}><Logo size={22} fg={color.white} dot={color.lemon} /><IconButton icon={X} label="Close" tone="glass" onPress={goBack} /></View>
      <View style={s.middle}>
        <Text v="display" center c={color.white}>Scan. Train.{'\n'}Stack days.</Text>
        <View style={[s.code, { width: size + 44, height: size + 44 }]}>
          {usable
            ? <View accessible accessibilityRole="image" accessibilityLabel="Check-in QR code"><QRCode value={qr.qrPayload} size={size} color={color.ink} backgroundColor={color.white} ecl="M" quietZone={8} /></View>
            : <View style={{ gap: 14, padding: 20, alignItems: 'center' }}><Text center>{error ? errorText(error) : 'Loading the code'}</Text>{error && <Button small label="Try again" busy={isFetching} onPress={() => void refetch()} />}</View>}
        </View>
        {usable && <Text v="strong" num center c={error ? color.sun : color.onInkSoft}>{error && left === 0 ? 'No connection. This code stops working soon.' : `New code in ${left} s`}</Text>}
      </View>
      <Text v="heading" center c={color.white}>{gym?.name}</Text>
      {gym?.code && <Text center c={color.onInkSoft}>New here? Join with code <Text v="strong" c={color.lemon} style={{ letterSpacing: 2 }}>{gym.code}</Text></Text>}
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.ink, paddingHorizontal: space.xl, gap: 4 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl },
  code: { backgroundColor: color.white, borderRadius: radius.section, alignItems: 'center', justifyContent: 'center' },
})
