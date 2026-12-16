import { useLocalSearchParams } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { Share2 } from 'lucide-react-native'
import { useRef, useState, type ComponentRef } from 'react'
import { Platform, Share, StyleSheet, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

import { useMe } from '@/api/auth'
import { useStreak } from '@/api/check-ins'
import { Logo, Prop } from '@/components/Brand'
import { Chips } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Tag } from '@/components/ui'
import { formatDay, todayIST } from '@/lib/dates'
import { plural } from '@/lib/format'
import { toastError } from '@/state/toast'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'

const TONES = [{ value: color.lav, label: 'Lavender' }, { value: color.sun, label: 'Sun' }, { value: color.sky, label: 'Sky' }, { value: color.rose, label: 'Rose' }, { value: color.lemon, label: 'Lemon' }] as const

export default function ShareCard() {
  const { badge: code } = useLocalSearchParams<{ badge?: string }>()
  const { data: me } = useMe()
  const gym = useCurrent()
  const streak = useStreak()
  const card = useRef<ComponentRef<typeof View>>(null)
  const [tone, setTone] = useState<string>(color.lav)
  const [busy, setBusy] = useState(false)
  const badge = streak.data?.badges.find((b) => b.code === code)
  const message = badge ? `I earned the ${badge.name} badge on CALFIT.` : `${plural(streak.data?.currentStreak ?? 0, 'day')} in a row on CALFIT.`

  const share = async () => {
    setBusy(true)
    try {
      if (Platform.OS !== 'web' && (await Sharing.isAvailableAsync())) {
        const uri = await captureRef(card, { format: 'png', quality: 1, width: 1080, height: 1350 })
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your streak' })
      } else await Share.share({ message })
    } catch { toastError('The card could not be shared. Try again.') } finally { setBusy(false) }
  }
  return (
    <Screen back title="Share your streak" footer={<Button label="Share" icon={Share2} busy={busy} disabled={!streak.data} onPress={() => void share()} />}>
      <Loaded query={streak} rows={1} height={400}>
        {(s) => (
          // 4:5, the tallest shape that feeds show without cropping. Fixed text sizes, because this becomes a picture.
          <View ref={card} collapsable={false} accessible accessibilityLabel={message} style={[st.card, { backgroundColor: tone }]}>
            <Prop kind="ring" paint="orange" size={150} rotate={14} style={{ right: -26, top: 46 }} />
            <Prop kind="dumbbell" paint="slate" size={140} rotate={-18} style={{ right: 44, top: 124 }} />
            <Prop kind="ball" paint="pink" size={54} style={{ right: 20, top: 244 }} />
            <Logo size={22} dot={color.white} />
            <View style={{ flex: 1 }} />
            {badge && <Tag tone="ink" label={badge.name} />}
            <Text allowFontScaling={false} v="hero" num style={{ fontSize: 132, lineHeight: 130 }}>{badge?.threshold ?? s.currentStreak}</Text>
            <Text allowFontScaling={false} v="display">{badge ? 'days. Earned.' : 'day streak.'}</Text>
            <Text allowFontScaling={false} v="label" style={{ marginTop: 10 }}>{me?.name} · {gym?.gymName ?? 'CALFIT'}{'\n'}{formatDay(todayIST())} · {plural(s.totalCheckIns, 'check-in')}</Text>
          </View>
        )}
      </Loaded>
      <Chips label="Card colour" options={TONES} value={tone} onChange={setTone} />
    </Screen>
  )
}

const st = StyleSheet.create({ card: { aspectRatio: 4 / 5, width: '100%', maxWidth: 400, alignSelf: 'center', padding: 28, overflow: 'hidden' } })
