import { memo } from 'react'
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg'

import { font } from '@/theme'

type Shape = 'circle' | 'shield' | 'star' | 'crown'
interface Look { shape: Shape; base: string; light: string; ink: string; rim?: string }

/** The streak badges: a shape for each tier and a colour for each step (the approved badge design). */
const LOOKS: Record<number, Look> = {
  3: { shape: 'circle', base: '#2FA866', light: '#B5EBC3', ink: '#0E3B22' },
  7: { shape: 'circle', base: '#3D7BEA', light: '#A9CAFF', ink: '#0F2856' },
  14: { shape: 'circle', base: '#7B5CE6', light: '#D5C8FF', ink: '#241457' },
  30: { shape: 'shield', base: '#F07A2A', light: '#FFD2A8', ink: '#4A1F02' },
  60: { shape: 'shield', base: '#E9549E', light: '#FFC4E6', ink: '#4D0C2E' },
  100: { shape: 'star', base: '#E3A400', light: '#FFE79A', ink: '#3F2D00' },
  200: { shape: 'star', base: '#4B23A8', light: '#D5C8FF', ink: '#1E0B52' },
  365: { shape: 'crown', base: '#12121A', light: '#F5C542', ink: '#12121A', rim: '#F5C542' },
  500: { shape: 'crown', base: 'url(#rainbow)', light: '#FFFFFF', ink: '#12121A', rim: '#FFFFFF' },
}
const fallback: Look = { shape: 'circle', base: '#3D7BEA', light: '#A9CAFF', ink: '#0F2856' }

const SHIELD = 'M50 6 L88 18 V48 C88 72 70 88 50 96 C30 88 12 72 12 48 V18 Z'
const SHIELD_IN = 'M50 17 L78 26 V48 C78 66 65 78 50 85 C35 78 22 66 22 48 V26 Z'
// A rosette: 12 points between two radii.
const burst = (cx: number, cy: number, outer: number, inner: number, points = 12) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer
    const a = (Math.PI * i) / points - Math.PI / 2
    return `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`
  }).join(' ') + ' Z'
const CROWN = 'M30 20 L36 6 L44 15 L50 3 L56 15 L64 6 L70 20 Z'

export const Medal = memo(function Medal({ days, size = 72, locked }: { days: number; size?: number; locked?: boolean }) {
  const look = LOOKS[days] ?? fallback
  const grey = '#C9C9D1'
  const base = locked ? 'none' : look.base
  const stroke = locked ? grey : (look.rim ?? 'none')
  const dash = locked ? '6 5' : undefined
  const fs = days >= 100 ? 26 : 30
  const cy = look.shape === 'crown' ? 60 : look.shape === 'shield' ? 52 : 50
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Defs>
        <LinearGradient id="rainbow" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FF5A5A" /><Stop offset="0.25" stopColor="#FFB13B" /><Stop offset="0.5" stopColor="#4BD07A" /><Stop offset="0.75" stopColor="#4C8DF6" /><Stop offset="1" stopColor="#9A5CF5" />
        </LinearGradient>
      </Defs>
      {look.shape === 'circle' && <G>
        <Circle cx={50} cy={50} r={44} fill={base} stroke={stroke} strokeWidth={locked ? 3 : 0} strokeDasharray={dash} />
        {!locked && <Circle cx={50} cy={50} r={33} fill={look.light} />}
      </G>}
      {look.shape === 'shield' && <G>
        <Path d={SHIELD} fill={base} stroke={stroke} strokeWidth={locked ? 3 : 0} strokeDasharray={dash} strokeLinejoin="round" />
        {!locked && <Path d={SHIELD_IN} fill={look.light} />}
      </G>}
      {look.shape === 'star' && <G>
        <Path d={burst(50, 50, 47, 38)} fill={base} stroke={stroke} strokeWidth={locked ? 3 : 0} strokeDasharray={dash} strokeLinejoin="round" />
        {!locked && <Circle cx={50} cy={50} r={30} fill={look.light} />}
      </G>}
      {look.shape === 'crown' && <G>
        <Path d={burst(50, 60, 39, 32, 14)} fill={base} stroke={stroke} strokeWidth={locked ? 3 : 2} strokeDasharray={dash} strokeLinejoin="round" />
        <Path d={CROWN} fill={locked ? 'none' : look.rim} stroke={locked ? grey : look.rim} strokeWidth={locked ? 3 : 1} strokeDasharray={dash} strokeLinejoin="round" />
        {!locked && <Circle cx={50} cy={60} r={25} fill={look.light} />}
      </G>}
      <SvgText x={50} y={cy + fs * 0.35} textAnchor="middle" fontFamily={font.extra} fontSize={fs} fill={locked ? '#9A9AA3' : look.ink}>{days}</SvgText>
    </Svg>
  )
})
