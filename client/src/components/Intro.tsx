import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'

import { color } from '@/theme'

import { Text } from './Text'

// The mark in its 100-unit box, the same shape as <Mark>: the ring's centre and radius, and the dot on an orbit around it.
const CX = 46.7
const CY = 52.2
const RING = 32
const DOT = 13
const ORBIT = 40.6
const DOT_ANGLE = -43.9
const RING_FROM = -74
const RING_SWEEP = 296 // Counter-clockwise, from beside the dot round to the open end.
const RING_LENGTH = (RING * RING_SWEEP * Math.PI) / 180

const at = (deg: number) => `${CX + RING * Math.cos((deg * Math.PI) / 180)} ${CY + RING * Math.sin((deg * Math.PI) / 180)}`
const RING_PATH = `M${at(RING_FROM)}A${RING} ${RING} 0 1 0 ${at(RING_FROM - RING_SWEEP)}`

const FONT = 50
const MARK = FONT * 1.25
const BIG = 2.1
const LETTERS = [...'calfit']

/** Length of the whole animation. Every step below is a slice of this one clock, in milliseconds. */
const END = 2600
/** How long that clock really takes: the same animation, played faster, because people see it on every start. */
const PLAY_MS = 1700

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** 0 to 1 while the clock runs from `from` to `to`, eased out. */
function step(t: number, from: number, to: number) {
  'worklet'
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return 1 - (1 - x) ** 3
}

interface Props {
  /** The session and account are still loading: the finished logo stays, turning, until they are there. */
  waiting: boolean
  /** The first frame is on screen, so the system splash can go. */
  onShown: () => void
  onDone: () => void
}

/** Opening animation: the dot flies in, the ring sweeps round, the mark moves aside and the name slides out. */
export function Intro({ waiting, onShown, onDone }: Props) {
  const still = useReducedMotion()
  const [width, setWidth] = useState(0)
  const [played, setPlayed] = useState(false)
  const t = useSharedValue(0)
  const spin = useSharedValue(0)
  const fade = useSharedValue(1)

  useEffect(() => {
    if (!width) return
    if (still) { t.value = END; setPlayed(true); return }
    t.value = withTiming(END, { duration: PLAY_MS, easing: Easing.linear }, (finished) => { if (finished) scheduleOnRN(setPlayed, true) })
  }, [width, still, t])

  useEffect(() => {
    if (!played) return
    if (waiting) {
      if (!still) spin.value = withDelay(500, withRepeat(withTiming(360, { duration: 1500, easing: Easing.inOut(Easing.cubic) }), -1))
      return
    }
    fade.value = withTiming(0, { duration: 260 }, (finished) => { if (finished) scheduleOnRN(onDone) })
    return () => cancelAnimation(spin)
  }, [played, waiting, still, spin, fade, onDone])

  const screen = useAnimatedStyle(() => ({ opacity: fade.value }))
  // Starts large in the middle of the screen and ends at its place in the row, with one clockwise turn on the way.
  const mark = useAnimatedStyle(() => {
    const p = step(t.value, 1150, 1750)
    return { transform: [{ translateX: (1 - p) * (width - MARK) / 2 }, { scale: interpolate(p, [0, 1], [BIG, 1]) }, { rotate: `${p * 360 + spin.value}deg` }] }
  })
  const ring = useAnimatedProps(() => ({ strokeDashoffset: RING_LENGTH * (1 - step(t.value, 380, 1080)) }))
  const ringShown = useAnimatedStyle(() => ({ opacity: t.value > 380 ? 1 : 0 }))
  const dot = useAnimatedStyle(() => {
    const p = step(t.value, 0, 480)
    const a = ((DOT_ANGLE - 115 * (1 - p)) * Math.PI) / 180
    return {
      opacity: Math.min(1, p * 2),
      transform: [{ translateX: ((CX + ORBIT * Math.cos(a) - 50) * MARK) / 100 }, { translateY: ((CY + ORBIT * Math.sin(a) - 50) * MARK) / 100 }, { scale: 0.3 + 0.7 * p }],
    }
  })

  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.screen, screen]}>
      {/* A tap skips ahead, for someone in a hurry at the front desk. */}
      <Pressable accessible accessibilityRole="image" accessibilityLabel="CALFIT" style={[StyleSheet.absoluteFill, s.centre]} onPress={() => { cancelAnimation(t); t.value = END; setPlayed(true) }}>
        <View style={[s.row, { opacity: width ? 1 : 0 }]} onLayout={(e) => { setWidth(e.nativeEvent.layout.width); onShown() }}>
          <Animated.View style={[s.mark, mark]}>
            <Animated.View style={[StyleSheet.absoluteFill, ringShown]}>
              <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
                <AnimatedPath animatedProps={ring} d={RING_PATH} fill="none" stroke={color.ink} strokeWidth={17} strokeLinecap="round" strokeDasharray={[RING_LENGTH, RING_LENGTH * 2]} />
              </Svg>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, dot]}>
              <Svg width={MARK} height={MARK} viewBox="0 0 100 100"><Circle cx={50} cy={50} r={DOT} fill={color.white} /></Svg>
            </Animated.View>
          </Animated.View>
          <View style={s.word}>
            {LETTERS.map((letter, i) => <Letter key={i} letter={letter} index={i} t={t} />)}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  )
}

function Letter({ letter, index, t }: { letter: string; index: number; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = step(t.value, 1420 + index * 90, 1720 + index * 90)
    return { opacity: p, transform: [{ translateX: (1 - p) * -12 }] }
  })
  return <Animated.View style={style}><Text v="heading" allowFontScaling={false} accessibilityRole="none" style={s.letter}>{letter}</Text></Animated.View>
}

const s = StyleSheet.create({
  screen: { backgroundColor: color.page },
  centre: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: FONT * 0.28 },
  mark: { width: MARK, height: MARK, transformOrigin: `${CX}% ${CY}%` },
  // Hidden overflow keeps the sliding letters clear of the mark.
  word: { flexDirection: 'row', overflow: 'hidden', paddingRight: 4 },
  letter: { fontSize: FONT, lineHeight: FONT * 1.2, letterSpacing: FONT * -0.045 },
})
