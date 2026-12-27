import type { UseQueryResult } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { BadgeCheck, Share2 } from 'lucide-react-native'
import { useRef, useState, type ComponentRef } from 'react'
import { Platform, Share, StyleSheet, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

import { useMe } from '@/api/auth'
import { useStreak } from '@/api/check-ins'
import { useFitness } from '@/api/workouts'
import { Logo, Prop } from '@/components/Brand'
import { Chips } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Tag } from '@/components/ui'
import { formatDay, todayIST } from '@/lib/dates'
import { plural } from '@/lib/format'
import { setText } from '@/lib/workout'
import { toastError } from '@/state/toast'
import { useCurrent } from '@/state/current'
import { color } from '@/theme'
import { ACCENTS } from '@/theme/accent'

// The card's own colours: fixed, whatever accent the app is in.
const TONES = [{ value: ACCENTS.lavender.lav, label: 'Lavender' }, { value: color.sun, label: 'Sun' }, { value: color.sky, label: 'Sky' }, { value: color.rose, label: 'Rose' }, { value: color.lemon, label: 'Lemon' }] as const

export default function ShareCard() {
  const { badge: code, exercise } = useLocalSearchParams<{ badge?: string; exercise?: string }>()
  const { data: me } = useMe()
  const gym = useCurrent()
  const streak = useStreak()
  const fitness = useFitness()
  const card = useRef<ComponentRef<typeof View>>(null)
  const [tone, setTone] = useState<string>(ACCENTS.lavender.lav)
  const [busy, setBusy] = useState(false)
  const badge = streak.data?.badges.find((b) => b.code === code)
  const record = fitness.data?.records.find((r) => r.exercise === exercise)
  // A record that was set a moment ago is still loading, so an older one must not be shared in its place.
  const ready = exercise ? !!record && !fitness.isFetching : !!streak.data
  const query: Pick<UseQueryResult<unknown>, 'data' | 'error' | 'refetch'> = exercise ? { data: ready ? record : undefined, error: fitness.error, refetch: fitness.refetch } : streak
  const message = record ? `New record on CALFIT: ${record.name}, ${setText(record)}.` : badge ? `I earned the ${badge.name} badge on CALFIT.` : `${plural(streak.data?.currentStreak ?? 0, 'day')} in a row on CALFIT.`

  const share = async () => {
    setBusy(true)
    try {
      if (Platform.OS !== 'web' && (await Sharing.isAvailableAsync())) {
        const uri = await captureRef(card, { format: 'png', quality: 1, width: 1080, height: 1350 })
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: record ? 'Share your record' : 'Share your streak' })
      } else await Share.share({ message })
    } catch { toastError('The card could not be shared. Try again.') } finally { setBusy(false) }
  }
  return (
    <Screen back title={exercise ? 'Share your record' : 'Share your streak'} footer={<Button label="Share" icon={Share2} busy={busy} disabled={!ready} onPress={() => void share()} />}>
      <Loaded query={query} rows={1} height={400}>
        {() => (
          // 4:5, the tallest shape that feeds show without cropping. Fixed text sizes, because this becomes a picture.
          <View ref={card} collapsable={false} accessible accessibilityLabel={message} style={[st.card, { backgroundColor: tone }]}>
            <Prop kind="ring" paint="orange" size={150} rotate={14} style={{ right: -26, top: 46 }} />
            <Prop kind="dumbbell" paint="slate" size={140} rotate={-18} style={{ right: 44, top: 124 }} />
            <Prop kind="ball" paint="pink" size={54} style={{ right: 20, top: 244 }} />
            <Logo size={22} dot={color.white} />
            <View style={{ flex: 1 }} />
            {record?.status === 'VERIFIED' && <Tag tone="ink" icon={BadgeCheck} label="Verified" />}
            {badge && <Tag tone="ink" label={badge.name} />}
            <Text allowFontScaling={false} v="hero" num style={[{ fontSize: 132, lineHeight: 130 }, record && { fontSize: 104, lineHeight: 104 }]}>{record?.weightKg ?? badge?.threshold ?? streak.data?.currentStreak}</Text>
            <Text allowFontScaling={false} v="display">{record ? `kg ${record.name.toLowerCase()}.` : badge ? 'days. Earned.' : 'day streak.'}</Text>
            <Text allowFontScaling={false} v="label" style={{ marginTop: 10 }}>{me?.name} · {gym?.gymName ?? 'CALFIT'}{'\n'}{formatDay(record?.performedOn ?? todayIST())} · {record ? plural(record.reps, 'rep') : plural(streak.data?.totalCheckIns ?? 0, 'check-in')}</Text>
          </View>
        )}
      </Loaded>
      <Chips label="Card colour" options={TONES} value={tone} onChange={setTone} />
    </Screen>
  )
}

const st = StyleSheet.create({ card: { aspectRatio: 4 / 5, width: '100%', maxWidth: 400, alignSelf: 'center', padding: 28, overflow: 'hidden' } })
