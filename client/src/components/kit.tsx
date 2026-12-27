// The pieces of the new CALFIT look: motion, icons, the mark, the streak dumbbell, rings, pills and the segmented control.
import { useEffect, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text as RNText, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native'
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg'

import { color, font } from '@/theme'

import { Avatar } from './ui'

const native = Platform.OS !== 'web'

// ---- motion
export const useAV = (n = 0) => useState(() => new Animated.Value(n))[0]
export const ease = (v: Animated.Value, toValue: number, duration = 300, o: Partial<Animated.TimingAnimationConfig> = {}) =>
  Animated.timing(v, { toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: native, ...o })
export const spring = (v: Animated.Value, toValue: number, bounciness = 12) => Animated.spring(v, { toValue, bounciness, speed: 14, useNativeDriver: native })

/** True when the phone asks for less motion. */
export function useCalm() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setOn)
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn)
    return () => sub.remove()
  }, [])
  return on
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
/** A button that shrinks a little while pressed. */
export function Press({ style, small = 0.96, onPressIn, onPressOut, ...p }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; small?: number }) {
  const v = useAV(1)
  return (
    <AnimatedPressable
      accessibilityRole="button" {...p}
      onPressIn={(e) => { spring(v, small, 0).start(); onPressIn?.(e) }}
      onPressOut={(e) => { spring(v, 1).start(); onPressOut?.(e) }}
      style={[style, { transform: [{ scale: v }] }]}
    />
  )
}

/** Turns between two faces: your streak and the homie streak, or a photo and its streak. */
export function Flip({ a, b, size }: { a: ReactNode; b?: ReactNode; size: number }) {
  const v = useAV(), calm = useCalm(), two = !!b && !calm
  useEffect(() => {
    v.setValue(0)
    if (!two) return
    const loop = Animated.loop(Animated.sequence([Animated.delay(2600), ease(v, 1, 520), Animated.delay(2400), ease(v, 2, 520), ease(v, 0, 0)]))
    loop.start()
    return () => loop.stop()
  }, [two, v])
  const face = (kid: ReactNode, front: boolean) => (
    <Animated.View style={[StyleSheet.absoluteFill, {
      alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden',
      opacity: v.interpolate({ inputRange: [0, 0.49, 0.5, 1.49, 1.5, 2], outputRange: front ? [1, 1, 0, 0, 1, 1] : [0, 0, 1, 1, 0, 0] }),
      transform: [{ perspective: 800 }, { rotateY: v.interpolate({ inputRange: [0, 2], outputRange: front ? ['0deg', '360deg'] : ['180deg', '540deg'] }) }],
    }]}>{kid}</Animated.View>
  )
  return <View style={{ width: size, height: size }}>{face(a, true)}{two && face(b, false)}</View>
}

// ---- text
const FACE = { 5: font.medium, 7: font.bold, 8: font.extra } as const
/** Text by size and weight, as the design specifies it. `c` is a colour. */
export function T({ s = 16, w = 5, c = color.ink, center, style, ...p }: TextProps & { s?: number; w?: 5 | 7 | 8; c?: string; center?: boolean }) {
  const big = s > 24
  return (
    <RNText
      maxFontSizeMultiplier={big ? 1.1 : 1.5} {...p}
      style={[{ fontFamily: FACE[w], fontSize: s, lineHeight: Math.round(s * (big ? 1.12 : 1.4)), letterSpacing: big ? s * -0.028 : 0, color: c, textAlign: center ? 'center' : undefined }, style]}
    />
  )
}

// ---- icons: line drawings on a 24 grid
const D = {
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.3 15.3L20 20',
  home: 'M4 10.8L12 4l8 6.8V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  com: 'M9 11.5a3.7 3.7 0 1 0 0-7.5 3.7 3.7 0 0 0 0 7.5zM2.5 20c.4-4 2.8-6 6.5-6s6.1 2 6.5 6M16 4.4a3.7 3.7 0 0 1 0 6.9M18 14.6c2.2.8 3.3 2.7 3.5 5.4',
  msg: 'M12 4c-5 0-8.5 3.3-8.5 7.5 0 2.2.9 4 2.5 5.4V20l3.2-1.6c.9.2 1.8.4 2.8.4 5 0 8.5-3.2 8.5-7.3S17 4 12 4z',
  hype: 'M3 12h18M6.5 8v8M9.5 5.5v13M14.5 5.5v13M17.5 8v8',
  plus: 'M12 5v14M5 12h14', back: 'M14.5 5L8 12l6.5 7', x: 'M6 6l12 12M18 6L6 18', dn: 'M7 10l5 5 5-5', go: 'M9 5l7 7-7 7',
  more: 'M6 12h.01M12 12h.01M18 12h.01', cog: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', tick: 'M5 12.5l4.5 4.5L19 7.5', fil: 'M4 7h16M7 12h10M10 17h4',
  grid: 'M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16', cam: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
  pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  share: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6',
  img: 'M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5L20 18M15.5 9.5h.01',
  send: 'M12 19V6M6 11.5L12 5.5l6 6',
  flip: 'M4.5 9.5A8 8 0 0 1 19 8.5M19.5 4v4.5H15M19.5 14.5A8 8 0 0 1 5 15.5M4.5 20v-4.5H9',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
} as const
export type IconName = keyof typeof D
export function Ic({ n, s = 26, c = color.ink, w }: { n: IconName; s?: number; c?: string; w?: number }) {
  return <Svg width={s} height={s} viewBox="0 0 24 24"><Path d={D[n]} fill="none" stroke={c} strokeWidth={w ?? (n === 'more' ? 3.4 : 1.75)} strokeLinecap="round" strokeLinejoin="round" /></Svg>
}
/** An icon button, 44 points, with an optional dot for something new. */
export function Ib({ n, t, on, c, dot, style }: { n: IconName; t: string; on: () => void; c?: string; dot?: string | false; style?: StyleProp<ViewStyle> }) {
  return (
    <Press accessibilityLabel={dot ? `${t}, new` : t} onPress={on} small={0.85} style={[s.ib, style]}>
      <Ic n={n} c={c} />
      {dot ? <View style={[s.dot, { backgroundColor: dot }]} /> : null}
    </Press>
  )
}

/** The CALFIT mark: an open ring and its dot. */
export const Mark = ({ s: size, a, b, style }: { s: number; a: string; b: string; style?: StyleProp<ViewStyle> }) => (
  <Svg width={size} height={size} viewBox="125 148 427 424" style={style}>
    <Path d="M378 206A161 161 0 1 0 494 341" fill="none" stroke={a} strokeWidth={86} strokeLinecap="round" />
    <Circle cx={481} cy={219} r={65} fill={b} />
  </Svg>
)

const PLATES = [[7, 10.5, 10, 3, 1], [4.7, 4.8, 4, 14.4, 1.7], [15.3, 4.8, 4, 14.4, 1.7], [0.9, 7.7, 3, 8.6, 1.4], [20.1, 7.7, 3, 8.6, 1.4]] as const
/** The streak mark: a glowing dumbbell beside every streak number. */
export function Db({ s: size = 16, c, dark }: { s?: number; c?: string; dark?: boolean }) {
  const fill = c ?? (dark ? (size < 20 ? color.lav : color.violet) : color.acc)
  const bar = (p: object) => PLATES.map(([x, y, width, height, rx], i) => <Rect key={i} x={x} y={y} width={width} height={height} rx={rx} {...p} />)
  return (
    <Svg width={size} height={size} viewBox="-4 -4 32 32">
      <G transform="rotate(-32 12 12)">
        {size >= 20 && bar({ stroke: color.violet, strokeOpacity: 0.28, strokeWidth: 7, fill: 'none' })}
        {bar({ stroke: dark ? color.soft : color.pale, strokeWidth: size < 20 ? 1.2 : 3, fill: 'none' })}
        {bar({ fill })}
      </G>
    </Svg>
  )
}
/** A number with the streak mark. */
export const Nd = ({ n, s: size = 14, z = 16, c }: { n: number | string; s?: number; z?: number; c?: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><T s={size} w={7} c={c}>{n}</T><Db s={z} c={c} /></View>
)

/** A face with a ring. `part` fills the ring (this week's check-ins); `fresh` makes it lavender. */
export function Ring({ name, url, part = 0, fresh, s: size = 66 }: { name: string | null; url: string | null | undefined; part?: number; fresh?: boolean; s?: number }) {
  const r = size / 2 - 2, len = 2 * Math.PI * r
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Avatar name={name} url={url} size={size - 12} />
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color.line} strokeWidth={3} />
        {part > 0 && <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={fresh ? color.lav : color.mute} strokeOpacity={fresh ? 1 : 0.45} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${len * Math.min(1, part)} ${len}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </Svg>
    </View>
  )
}

// ---- controls
// Getters: the accent can change while the app runs.
const BTN: Record<'lav' | 'soft' | 'ink' | 'clear', readonly [string, string]> = {
  get lav() { return [color.lav, color.ink] as const }, get soft() { return [color.soft, color.ink] as const }, ink: [color.ink, color.onInk], clear: ['transparent', color.ink],
}
/** The round button of the new look. `h`: the short one. */
export function Btn({ t, on, k = 'lav', h, style, disabled }: { t: string; on: () => void; k?: keyof typeof BTN; h?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const [bg, fg] = BTN[k]
  return (
    <Press accessibilityLabel={t} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={on} hitSlop={h ? 4 : 0} style={[{ height: h ? 36 : 48, borderRadius: 99, paddingHorizontal: h ? 16 : 24, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, style]}>
      <T s={h ? 14 : 16} w={7} c={fg} numberOfLines={1}>{t}</T>
    </Press>
  )
}

/** Two to four choices in a pill; the white one slides to the choice. */
export function Seg<V extends string | number>({ o, v, on, label }: { o: [V, string][]; v: V; on: (v: V) => void; label?: string }) {
  const [w, setW] = useState(0), i = Math.max(0, o.findIndex((x) => x[0] === v)), x = useAV(i), cell = (w - 6) / o.length
  useEffect(() => { spring(x, i, 6).start() }, [i, x])
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[s.seg, { backgroundColor: color.soft }]}>
      {w > 0 && <Animated.View style={[s.segOn, { width: cell, transform: [{ translateX: Animated.multiply(x, cell) }] }]} />}
      {o.map(([k, t]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: k === v }} onPress={() => on(k)} style={s.segCell}>
          <T s={14} w={7} c={k === v ? color.ink : color.mute} numberOfLines={1}>{t}</T>
        </Pressable>
      ))}
    </View>
  )
}

export const Pill = ({ children, bg = color.pale }: { children: ReactNode; bg?: string }) => (
  <View style={{ backgroundColor: bg, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5, alignSelf: 'flex-start' }}>{typeof children === 'string' ? <T s={14} w={7}>{children}</T> : children}</View>
)

/** A thin lavender progress bar. */
export const Bar = ({ p, bg = color.soft }: { p: number; bg?: string }) => (
  <View style={{ height: 6, borderRadius: 3, backgroundColor: bg, overflow: 'hidden' }}>
    <View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, Math.max(0, p * 100))}%`, backgroundColor: color.lav }} />
  </View>
)

/** The tab title: big, with an optional chevron that opens a picker. */
export const Title = ({ t, on, right }: { t: string; on?: () => void; right?: ReactNode }) => (
  <View style={s.title}>
    <Pressable disabled={!on} accessibilityRole={on ? 'button' : 'header'} onPress={on} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <T s={25} w={8} numberOfLines={1} style={{ flexShrink: 1 }}>{t}</T>
      {on && <Ic n="dn" s={20} c={color.mute} w={2.2} />}
    </Pressable>
    {right}
  </View>
)

const EDGE = 'M' + Array.from({ length: 72 }, (_, i) => { const a = (i * Math.PI) / 36, r = 39 + 2.6 * Math.cos(12 * a); return `${(45 + r * Math.sin(a)).toFixed(1)} ${(45 - r * Math.cos(a)).toFixed(1)}` }).join('L') + 'z'
/** A streak badge: earned, or a ring that shows how close it is. */
export function Medal({ b, p, size = 94 }: { b: number; p: number; size?: number }) {
  const ok = p >= 1, len = 2 * Math.PI * 32
  return (
    <Svg width={size} height={size} viewBox="0 0 90 90" accessibilityLabel={`${b} day badge, ${ok ? 'earned' : 'not earned yet'}`}>
      <Path d={EDGE} fill={ok ? color.lav : color.soft} />
      <Circle cx={45} cy={45} r={32} fill={ok ? color.ink : color.app} />
      {ok
        ? <Circle cx={45} cy={45} r={28.5} fill="none" stroke={color.lav} strokeOpacity={0.5} />
        : <Circle cx={45} cy={45} r={32} fill="none" stroke={color.lav} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${len * Math.max(0, p)} ${len}`} transform="rotate(-90 45 45)" />}
      <SvgText x={45} y={54} textAnchor="middle" fontSize={String(b).length > 2 ? 21 : 26} fontFamily={font.extra} fill={ok ? color.onInk : color.mute}>{b}</SvgText>
    </Svg>
  )
}

const s = StyleSheet.create({
  ib: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 9, right: 8, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: color.app },
  seg: { flexDirection: 'row', borderRadius: 99, padding: 3 },
  segOn: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: 99, backgroundColor: color.app },
  segCell: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center' },
  title: { height: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: 4 },
})
