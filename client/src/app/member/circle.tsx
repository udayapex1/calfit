import { router } from 'expo-router'
import { useEffect } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'

import { useMe } from '@/api/auth'
import { useStreak } from '@/api/check-ins'
import { useBuddies } from '@/api/together'
import { Btn, Db, ease, Flip, Ib, T, Title, useAV } from '@/components/kit'
import { Avatar } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { color, DOCK_HEIGHT } from '@/theme'

const SIZE = 330, R = 128, LEN = 2 * Math.PI * R, Arc = Animated.createAnimatedComponent(Circle)
interface Face { id: string; name: string | null; url: string | null; inn: boolean; me?: boolean }

/** You and your homies. The colour reaches round as each one checks in today. */
export default function CircleTab() {
  const { data: me } = useMe()
  const streak = useStreak().data
  const buddies = useBuddies()
  const { top, bottom } = useSafeAreaInsets()
  const items = buddies.data?.items ?? []
  const inn = !!streak?.checkedInToday
  const faces: Face[] = [{ id: me?.id ?? 'me', name: me?.name ?? null, url: me?.avatarUrl ?? null, inn, me: true }, ...items.map((b) => ({ id: b.partner.userId, name: b.partner.name, url: b.partner.avatarUrl, inn: b.partnerToday }))]
  const n = faces.length, k = faces.filter((f) => f.inn).length, full = n > 1 && k === n
  const together = Math.max(0, ...items.map((b) => b.current))
  const arc = useAV(k / n)
  useEffect(() => { ease(arc, k / n, 900, { useNativeDriver: false }).start() }, [k, n, arc])
  const z = Math.max(28, Math.min(56, (LEN / n) * 0.8))
  const wait = faces.filter((f) => !f.inn && !f.me).map((f) => (f.name ?? 'someone').split(' ')[0])
  const line = n === 1 ? 'Add homies. When everyone checks in, your streak together grows'
    : full ? 'Everyone checked in today'
      : !inn ? 'Hold the centre button to check in'
        : `Waiting for ${wait.length > 2 ? `${wait.slice(0, 2).join(', ')} and ${wait.length - 2} more` : wait.join(' and ')}`
  const Mid = ({ v, t }: { v: number; t: string }) => <View style={{ alignItems: 'center' }}><Db s={42} /><T s={66} w={8}>{v}</T><T w={7} c={color.mute}>{t}</T></View>
  return (
    <View style={[s.page, { paddingTop: top, paddingBottom: Math.max(14, bottom) + DOCK_HEIGHT + 24 }]}>
      <View style={{ paddingHorizontal: 16, marginRight: -8 }}><Title t="Your circle" right={<Ib n="plus" t="Add homies" on={() => router.push('/buddies')} />} /></View>
      <View style={s.mid}>
        <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color.soft} strokeWidth={22} />
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={104} fill="none" stroke={color.mute} strokeOpacity={0.35} strokeWidth={5} strokeDasharray="1.5 9.391" />
            <Arc cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color.lav} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${LEN} ${LEN}`} strokeDashoffset={arc.interpolate({ inputRange: [0, 1], outputRange: [LEN, 0] })} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
          </Svg>
          {faces.map((f, i) => {
            const a = (i * 2 * Math.PI) / n
            const label = f.me ? (f.inn ? 'You, in today' : 'You. Check in') : `${f.name ?? 'Homie'}, ${f.inn ? 'in today' : 'not in yet'}`
            return (
              <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
                onPress={() => (f.me ? (f.inn ? router.navigate('/member/me') : router.push('/check-in')) : openPerson(f.id))}
                style={[s.face, { left: SIZE / 2 + R * Math.sin(a) - z / 2 - 3, top: SIZE / 2 - R * Math.cos(a) - z / 2 - 3, borderRadius: z, borderColor: f.inn ? color.app : color.line }]}>
                <View style={{ opacity: f.inn ? 1 : 0.4 }}><Avatar name={f.name} url={f.url} size={z} /></View>
              </Pressable>
            )
          })}
          <View pointerEvents="none"><Flip size={170} a={<Mid v={streak?.currentStreak ?? 0} t="your streak" />} b={items.length ? <Mid v={together} t="together" /> : undefined} /></View>
        </View>
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 8, paddingHorizontal: 20 }}>
          {n > 1 ? <T s={28} w={7} center>{full ? 'Circle complete' : `${k} of ${n} in today`}</T> : <Btn h k="soft" t="Add homies" on={() => router.push('/buddies')} />}
          <T c={color.mute} center>{line}</T>
        </View>
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        {inn ? <Btn t="Log workout" on={() => router.push('/workouts/log')} /> : <Btn t="Check in" on={() => router.push('/check-in')} />}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.app },
  mid: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 22 },
  face: { position: 'absolute', borderWidth: 3, backgroundColor: color.app },
})
