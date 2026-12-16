import { useEffect, useId } from 'react'
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, Easing } from 'react-native-reanimated'
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

import { color } from '@/theme'

import { Text } from './Text'

/** An open ring (the club) with one dot completing it (you). */
export const Mark = ({ size = 36, fg = color.ink, dot = color.violet }: { size?: number; fg?: string; dot?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <G transform="rotate(4 50 52)"><Path d="M78.3 46.5A32 32 0 1 1 53.5 21.2" fill="none" stroke={fg} strokeWidth={17} strokeLinecap="round" /></G>
    <Circle cx={76} cy={24} r={13} fill={dot} />
  </Svg>
)

export const Logo = ({ size = 26, fg = color.ink, dot }: { size?: number; fg?: string; dot?: string }) => (
  <View accessible accessibilityRole="image" accessibilityLabel="CALFIT" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.28 }}>
    <Mark size={size * 1.25} fg={fg} dot={dot} />
    <Text v="heading" c={fg} allowFontScaling={false} style={{ fontSize: size, lineHeight: size * 1.2, letterSpacing: size * -0.045 }}>calfit</Text>
  </View>
)

const PAINT = {
  orange: ['#ffd27a', '#ff9d1c', '#b85a00'], slate: ['#8b95a1', '#4a535e', '#1f242b'], mauve: ['#e6d8e4', '#a890a6', '#5f4b60'],
  yellow: ['#fff6a0', '#ffd91f', '#b48e00'], cream: ['#fff1e6', '#f2c9ac', '#b98564'], teal: ['#a5cfc4', '#4f857b', '#234942'],
  violet: ['#ded3ff', '#9a7cf5', '#4f33b0'], pink: ['#ffd9fa', '#ff8aee', '#b23aa2'],
} as const

interface PropProps { kind: 'ring' | 'ball' | 'bell' | 'dumbbell'; paint: keyof typeof PAINT; size: number; rotate?: number; delay?: number; style?: StyleProp<ViewStyle> }

/** A soft 3D fitness prop that bobs gently behind the content. Still when the system asks for less motion. */
export function Prop({ kind, paint, size, rotate = 0, delay = 0, style }: PropProps) {
  const id = useId().replace(/\W/g, '')
  const [hi, mid, lo] = PAINT[paint]
  const fill = `url(#${id})`
  const still = useReducedMotion()
  const y = useSharedValue(0)
  useEffect(() => {
    if (!still) y.value = withDelay(delay, withRepeat(withTiming(1, { duration: 3300, easing: Easing.inOut(Easing.sin) }), -1, true))
  }, [still, delay, y])
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * -8 }, { rotate: `${rotate}deg` }] }))
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ position: 'absolute', width: size, height: size }, style, shadow, bob]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs><RadialGradient id={id} cx="34%" cy="28%" r="80%"><Stop offset="0" stopColor={hi} /><Stop offset="0.55" stopColor={mid} /><Stop offset="1" stopColor={lo} /></RadialGradient></Defs>
        {kind === 'ball' && <Circle cx={50} cy={50} r={46} fill={fill} />}
        {kind === 'ring' && <><Path fill={fill} fillRule="evenodd" d="M50 4a46 46 0 1 1 0 92 46 46 0 1 1 0-92zm0 28a18 18 0 1 0 0 36 18 18 0 1 0 0-36z" /><Circle cx={50} cy={50} r={18} fill="none" stroke={lo} strokeOpacity={0.5} strokeWidth={5} /></>}
        {kind === 'bell' && <><Path d="M32 40C26 8 74 8 68 40" fill="none" stroke={fill} strokeWidth={13} strokeLinecap="round" /><Circle cx={50} cy={64} r={33} fill={fill} /></>}
        {kind === 'dumbbell' && <G fill={fill}><Rect x={26} y={43} width={48} height={14} rx={7} /><Rect x={8} y={24} width={22} height={52} rx={11} /><Rect x={70} y={24} width={22} height={52} rx={11} /></G>}
      </Svg>
    </Animated.View>
  )
}
const shadow: ViewStyle = Platform.select<ViewStyle>({
  ios: { shadowColor: color.ink, shadowOpacity: 0.22, shadowRadius: 9, shadowOffset: { width: 0, height: 10 } },
  default: { filter: 'drop-shadow(0px 12px 14px rgba(18,18,26,0.22))' },
})
