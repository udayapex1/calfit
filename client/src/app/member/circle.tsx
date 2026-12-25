import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle as SvgCircle } from 'react-native-svg'

import { useMe } from '@/api/auth'
import { useStreak } from '@/api/check-ins'
import { useCircles, usePoke } from '@/api/circle'
import type { Circle, CirclePerson } from '@/api/types'
import { Confetti } from '@/components/Confetti'
import { Btn, Db, ease, Flip, Ib, spring, T, Title, useAV } from '@/components/kit'
import { Sheet } from '@/components/Sheet'
import { Avatar, Row } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { firstName } from '@/lib/format'
import { toast } from '@/state/toast'
import { color, DOCK_HEIGHT } from '@/theme'

const SIZE = 330, R = 128, LEN = 2 * Math.PI * R, Arc = Animated.createAnimatedComponent(SvgCircle)
const names = (a: string[]) => (a.length > 3 ? `${a.length} homies` : a.join(', ').replace(/, ([^,]*)$/, ' and $1'))

/** Everyone in your circle. The colour reaches the next person each time someone checks in. */
export default function CircleTab() {
  const { data: me } = useMe()
  const streak = useStreak().data
  const circles = useCircles(me?.ageGroup === 'ADULT')
  const { top, bottom } = useSafeAreaInsets()
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [pick, setPick] = useState(false)
  const all = circles.data ? [circles.data.circle, ...circles.data.memberOf] : []
  const c: Circle | undefined = all.find((x) => x.owner.userId === ownerId) ?? all[0]
  const mine = !c || c.owner.userId === me?.id
  const people = c?.people ?? (me ? [{ person: { userId: me.id, name: me.name, username: me.username, avatarUrl: me.avatarUrl }, isMe: true, isOwner: true, inToday: !!streak?.checkedInToday, checkedInAt: null, pokedByMe: false }] : [])
  const n = Math.max(1, people.length), k = people.filter((p) => p.inToday).length
  const inn = !!streak?.checkedInToday
  const alone = n < 2
  const full = !!c?.complete

  // The colour runs round to the last check-in; the circle bursts when it closes.
  const arc = useAV(k / n)
  useEffect(() => { ease(arc, k / n, 900, { useNativeDriver: false }).start() }, [k, n, arc])
  const [burst, setBurst] = useState(0)
  const was = useRef<boolean | null>(null)
  useEffect(() => {
    if (was.current === false && full) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      setBurst((b) => b + 1)
    }
    was.current = full
  }, [full])
  useEffect(() => { was.current = null }, [ownerId])

  const poke = usePoke((again) => toast(again ? 'One poke a day' : 'Poked'))
  const wait = people.filter((p) => !p.inToday && !p.isMe).map((p) => firstName(p.person.name))
  const line = alone ? 'Add homies. When everyone checks in, your homie streak gets +1'
    : full ? `Everyone checked in. +1 homie streak`
      : !inn && !wait.length ? 'Everyone is in. Hold the centre button to join them'
        : !inn ? 'Hold the centre button to check in'
          : `Waiting for ${names(wait)}. Tap to poke`
  const z = Math.max(26, Math.min(56, (LEN / n) * 0.8))
  const Mid = ({ v, t }: { v: number; t: string }) => <View style={{ alignItems: 'center' }}><Db s={42} /><T s={66} w={8}>{v}</T><T w={7} c={color.mute}>{t}</T></View>
  const title = mine ? 'Your circle' : `${firstName(c?.owner.name ?? null)}'s circle`

  return (
    <View style={[s.page, { paddingTop: top, paddingBottom: Math.max(14, bottom) + DOCK_HEIGHT + 24 }]}>
      <View style={{ paddingHorizontal: 16, marginRight: -8 }}>
        <Title t={title} on={all.length > 1 ? () => setPick(true) : undefined} right={<Ib n="plus" t="Add homies" on={() => router.push('/homies')} dot={!!circles.data?.incoming.length && color.alert} />} />
      </View>
      <View style={s.mid}>
        <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
            <SvgCircle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color.soft} strokeWidth={22} />
            <SvgCircle cx={SIZE / 2} cy={SIZE / 2} r={104} fill="none" stroke={color.mute} strokeOpacity={0.35} strokeWidth={5} strokeDasharray="1.5 9.391" />
            <Arc cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color.lav} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${LEN} ${LEN}`} strokeDashoffset={arc.interpolate({ inputRange: [0, 1], outputRange: [LEN, 0] })} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
          </Svg>
          {people.map((p, i) => <Face key={p.person.userId} p={p} z={z} angle={(i * 2 * Math.PI) / n} poke={() => poke.mutate(p.person.userId)} />)}
          <View pointerEvents="none">
            <Flip size={170} a={<Mid v={streak?.currentStreak ?? 0} t="your streak" />} b={alone ? undefined : <Mid v={c?.streak.current ?? 0} t="homie streak" />} />
          </View>
        </View>
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 8, paddingHorizontal: 20 }}>
          {alone ? <Btn h k="soft" t="Add homies" on={() => router.push('/homies')} /> : <T s={28} w={7} center>{full ? 'Circle complete' : `${k} of ${n} in today`}</T>}
          <T c={color.mute} center>{line}</T>
        </View>
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        {inn ? <Btn t={full ? 'Share your streak' : 'Log workout'} on={() => router.push(full ? '/share' : '/workouts/log')} /> : <Btn t="Check in" on={() => router.push('/check-in')} />}
      </View>
      {burst > 0 && <Confetti key={burst} />}
      <Sheet open={pick} onClose={() => setPick(false)} title="Circles">
        {all.map((x) => (
          <Row key={x.owner.userId} left={<Avatar name={x.owner.name} url={x.owner.avatarUrl} />} title={x.owner.userId === me?.id ? 'Your circle' : `${firstName(x.owner.name)}'s circle`}
            sub={`${x.done} of ${x.total} in today · ${x.streak.current} day homie streak`} selected={x.owner.userId === c?.owner.userId} chevron={false}
            onPress={() => { setOwnerId(x.owner.userId); setPick(false) }} />
        ))}
      </Sheet>
    </View>
  )
}

/** One person on the ring. Tap: their profile when in, a poke when not, the check-in for you. */
function Face({ p, z, angle, poke }: { p: CirclePerson; z: number; angle: number; poke: () => void }) {
  const hop = useAV(1)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (p.inToday) { hop.setValue(1.4); spring(hop, 1).start() }
  }, [p.inToday, hop])
  const name = p.isMe ? 'You' : (p.person.name ?? 'Homie')
  const tap = () => {
    if (p.inToday) return p.isMe ? router.navigate('/member/me') : openPerson(p.person.userId)
    if (p.isMe) return router.push('/check-in')
    hop.setValue(0.8); spring(hop, 1, 18).start()
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    poke()
  }
  return (
    <Animated.View style={{ position: 'absolute', left: SIZE / 2 + R * Math.sin(angle) - z / 2 - 3, top: SIZE / 2 - R * Math.cos(angle) - z / 2 - 3, transform: [{ scale: hop }] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={p.inToday ? `${name}, in today` : p.isMe ? 'Check in' : `Poke ${name}`} hitSlop={6} onPress={tap}
        style={{ borderRadius: z, borderWidth: 3, borderColor: p.inToday ? color.app : p.pokedByMe ? color.lav : color.line, backgroundColor: color.app }}>
        <View style={{ opacity: p.inToday ? 1 : 0.4 }}><Avatar name={p.person.name} url={p.person.avatarUrl} size={z} /></View>
      </Pressable>
    </Animated.View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.app },
  mid: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 22 },
})
