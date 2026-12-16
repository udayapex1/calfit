import { useEffect, useMemo } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'

import { color } from '@/theme'

const COLORS = [color.lav, color.sun, color.sky, color.rose, color.lemon, color.mint, color.ink]
const COUNT = 42

/** One burst in the palette colours. Nothing when the system asks for less motion. */
export function Confetti() {
  const still = useReducedMotion()
  const { width, height } = useWindowDimensions()
  const pieces = useMemo(() => Array.from({ length: COUNT }, (_, i) => ({
    x: Math.random() * width, drift: (Math.random() - 0.5) * 120, delay: Math.random() * 350, size: 7 + Math.random() * 8, spin: (Math.random() - 0.5) * 900, fill: COLORS[i % COLORS.length] as string, round: i % 3 === 0,
  })), [width])
  if (still) return null
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>{pieces.map((p, i) => <Piece key={i} {...p} fall={height + 40} />)}</View>
}

function Piece({ x, drift, delay, size, spin, fill, round, fall }: { x: number; drift: number; delay: number; size: number; spin: number; fill: string; round: boolean; fall: number }) {
  const t = useSharedValue(0)
  useEffect(() => { t.value = withDelay(delay, withTiming(1, { duration: 2300, easing: Easing.in(Easing.quad) })) }, [delay, t])
  const move = useAnimatedStyle(() => ({ opacity: t.value > 0.85 ? (1 - t.value) / 0.15 : 1, transform: [{ translateY: t.value * fall }, { translateX: t.value * drift }, { rotate: `${t.value * spin}deg` }] }))
  return <Animated.View style={[{ position: 'absolute', top: -20, left: x, width: size, height: round ? size : size * 1.6, borderRadius: round ? size : 2, backgroundColor: fill }, move]} />
}
