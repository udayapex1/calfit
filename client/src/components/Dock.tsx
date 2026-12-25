import * as Haptics from 'expo-haptics'
import { router, type Href } from 'expo-router'
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs'
import { useEffect, useRef } from 'react'
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'

import { useStreak } from '@/api/check-ins'
import { useBuddies } from '@/api/together'
import { color, DOCK_HEIGHT } from '@/theme'

import { ease, Mark, spring, T, useAV } from './kit'
import { InTabs } from './Screen'

/** The member tabs, in order. `circle` is the centre button. */
export const DOCK_TABS = [['index', 'Home'], ['community', 'Community'], ['circle', 'Circle'], ['leaderboard', 'Aura'], ['me', 'You']] as const
type TabName = (typeof DOCK_TABS)[number][0]

const ICON: Record<Exclude<TabName, 'circle'>, [string, string]> = { // [the shape, filled when open; a line on top]
  index: ['M4 10.6L10.9 4.7a1.7 1.7 0 0 1 2.2 0L20 10.6V18.4a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 18.4z', 'M12 20v-5.5'],
  community: ['M9 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM2.3 20c.4-4 2.9-6 6.7-6s6.3 2 6.7 6z', 'M15.8 4.3a3.7 3.7 0 0 1 0 7M18 14.4c2.3.8 3.6 2.7 3.9 5.6'],
  leaderboard: ['M4.9 12.5h1.6a1.4 1.4 0 0 1 1.4 1.4v6.3H3.5v-6.3a1.4 1.4 0 0 1 1.4-1.4zM11.2 4h1.6a1.4 1.4 0 0 1 1.4 1.4v14.8H9.8V5.4A1.4 1.4 0 0 1 11.2 4zM17.5 8.8h1.6a1.4 1.4 0 0 1 1.4 1.4v10h-4.4v-10a1.4 1.4 0 0 1 1.4-1.4z', ''],
  me: ['M12 11.7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.3 20.5c.5-4.4 3.4-6.5 7.7-6.5s7.2 2.1 7.7 6.5z', ''],
}
const IDLE = '#A9A2BC'
const native = Platform.OS !== 'web'

/** The five member tabs under the Ink dock. */
export function MemberTabs() {
  return (
    <InTabs value>
      <Tabs tabBar={(p) => <Dock {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.app }, animation: 'fade' }}>
        {DOCK_TABS.map(([name, title]) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
      </Tabs>
    </InTabs>
  )
}

function Item({ n, t, on, press, dot }: { n: Exclude<TabName, 'circle'>; t: string; on: boolean; press: () => void; dot?: string }) {
  const v = useAV(on ? 1 : 0), [body, line] = ICON[n], c = on ? color.lav : IDLE
  useEffect(() => { spring(v, on ? 1 : 0, 14).start() }, [on, v])
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={dot ? `${t}, new` : t} accessibilityState={{ selected: on }} onPress={press} style={s.item}>
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
        <Svg width={23} height={23} viewBox="0 0 24 24">
          <Path d={body} fill={on ? color.lav : 'none'} stroke={c} strokeWidth={1.8} strokeLinejoin="round" />
          {line ? <Path d={line} fill="none" stroke={on && n === 'index' ? color.ink : c} strokeWidth={1.8} strokeLinecap="round" /> : null}
        </Svg>
        {dot && !on ? <View style={[s.dot, { backgroundColor: dot }]} /> : null}
      </Animated.View>
      <Animated.View style={{ position: 'absolute', bottom: 7, opacity: v, transform: [{ scale: v }] }}>
        <T s={11} w={7} c={color.onInk} numberOfLines={1} maxFontSizeMultiplier={1}>{t}</T>
      </Animated.View>
    </Pressable>
  )
}

const Arc = Animated.createAnimatedComponent(Circle), LEN = 2 * Math.PI * 28

/** Today's part of your circle: you and your streak-together friends. */
function useCircleToday() {
  const streak = useStreak().data
  const buddies = useBuddies().data?.items ?? []
  const inn = !!streak?.checkedInToday
  const done = buddies.filter((b) => b.partnerToday).length
  return { inn, part: (Number(inn) + done) / (1 + buddies.length) }
}

/** Tap: your circle. Hold: the check-in scanner, or a new post once you are in. */
function Centre({ press }: { press: () => void }) {
  const { inn, part } = useCircleToday(), v = useAV(1), a = useAV(part)
  useEffect(() => { ease(a, part, 900, { useNativeDriver: false }).start() }, [part, a])
  const hold: Href = inn ? '/posts/new' : '/check-in'
  const holdWord = inn ? 'share a post' : 'check in'
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`Your circle. Hold to ${holdWord}`}
      accessibilityActions={[{ name: 'longpress', label: inn ? 'Share a post' : 'Check in' }]} onAccessibilityAction={() => router.push(hold)}
      delayLongPress={450} onPressIn={() => spring(v, 1.2, 4).start()} onPressOut={() => spring(v, 1).start()} onPress={press}
      onLongPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); router.push(hold) }}
      style={s.centre}
    >
      <Animated.View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: v }] }}>
        <View style={s.disc}><Mark s={27} a={color.ink} b={color.white} /></View>
        <Svg width={60} height={60} style={StyleSheet.absoluteFill}>
          <Circle cx={30} cy={30} r={28} fill="none" stroke={color.line} strokeWidth={3} />
          <Arc cx={30} cy={30} r={28} fill="none" stroke={color.lav} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${LEN} ${LEN}`} strokeDashoffset={a.interpolate({ inputRange: [0, 1], outputRange: [LEN, 0] })} transform="rotate(-90 30 30)" />
        </Svg>
      </Animated.View>
    </Pressable>
  )
}

function Dock({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets(), now = state.routes[state.index]?.name, w = useRef(0), was = useRef(state.index), x = useAV(), y = useAV(), o = useAV()
  const order = DOCK_TABS.map(([n]) => n as string)
  const at = (n: number) => { const side = (w.current - 96) / 4; return n === 2 ? w.current / 2 : n < 2 ? side * (n + 0.5) : side * (n - 0.5) + 96 }
  const slot = order.indexOf(now ?? '')
  useEffect(() => { // the dot of the mark hops to the tab you pick
    const from = was.current; was.current = slot
    if (from === slot || from < 0 || slot < 0 || !w.current) return
    x.setValue(at(from)); o.setValue(1); y.setValue(0)
    Animated.parallel([Animated.timing(x, { toValue: at(slot), duration: 430, useNativeDriver: native }), Animated.timing(y, { toValue: 1, duration: 430, useNativeDriver: native })]).start(() => o.setValue(0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot])
  const press = (n: string) => () => {
    const r = state.routes.find((q) => q.name === n)
    if (!r) return
    const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true })
    if (!e.defaultPrevented && now !== n) navigateToTab(r.key)
  }
  return (
    <View accessibilityRole="tablist" onLayout={(e) => { w.current = e.nativeEvent.layout.width }} style={[s.dock, { bottom: Math.max(14, bottom) }]}>
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
        <View style={[s.side, { borderTopLeftRadius: 30, borderBottomLeftRadius: 30 }]} />
        <Svg width={110} height={60} viewBox="-2 0 110 60" style={{ marginHorizontal: -1 }}><Path fill={color.ink} d="M-2 0H8C20 0 22 5.5 26 12.5 31 24 41 32.5 53 32.5S75 24 80 12.5C84 5.5 86 0 98 0h10v60H-2z" /></Svg>
        <View style={[s.side, { borderTopRightRadius: 30, borderBottomRightRadius: 30 }]} />
      </View>
      {DOCK_TABS.map(([n, t]) => (n === 'circle' ? <View key={n} style={{ width: 96 }} /> : <Item key={n} n={n} t={t} on={now === n} press={press(n)} />))}
      <Animated.View pointerEvents="none" style={[s.hop, { opacity: o, transform: [{ translateX: x }, { translateY: y.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -52, -70, -52, 0] }) }] }]} />
      <Centre press={press('circle')} />
    </View>
  )
}

const s = StyleSheet.create({
  dock: { position: 'absolute', left: 14, right: 14, height: DOCK_HEIGHT, flexDirection: 'row' },
  side: { flex: 1, backgroundColor: color.ink },
  item: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -3, right: -5, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: color.ink },
  hop: { position: 'absolute', left: -4, top: 40, width: 9, height: 9, borderRadius: 5, backgroundColor: '#9B7FF5' },
  centre: { position: 'absolute', top: -31, left: '50%', marginLeft: -30, width: 60, height: 60 },
  disc: { width: 50, height: 50, borderRadius: 25, backgroundColor: color.lav, alignItems: 'center', justifyContent: 'center' },
})
