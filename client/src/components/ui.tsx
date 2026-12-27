import { Image } from 'expo-image'
import type { LucideIcon } from 'lucide-react-native'
import { ChevronRight } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native'

import { initials } from '@/lib/format'
import { color, radius, space, toneColor, type Tone } from '@/theme'

import { Text } from './Text'

const BUTTON = {
  ink: { bg: color.ink, fg: color.white },
  light: { bg: color.white, fg: color.ink },
  soft: { bg: color.inkWash, fg: color.ink },
  lemon: { bg: color.lemon, fg: color.ink },
  danger: { bg: color.dangerWash, fg: color.danger },
  glass: { bg: color.onInkCard, fg: color.white },
} as const

interface ButtonProps {
  label: string
  onPress: () => void
  variant?: keyof typeof BUTTON
  icon?: LucideIcon
  small?: boolean
  busy?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  hint?: string
}
export function Button({ label, onPress, variant = 'ink', icon: Icon, small, busy, disabled, style, hint }: ButtonProps) {
  const { bg, fg } = BUTTON[variant]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      hitSlop={small ? 4 : 0}
      style={({ pressed }) => [
        s.button, small && s.buttonSmall, { backgroundColor: bg }, variant === 'light' && s.outlined,
        pressed && s.pressed, disabled && s.disabled, style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <>
        {Icon && <Icon size={small ? 16 : 19} color={fg} strokeWidth={2.4} />}
        <Text v={small ? 'label' : 'strong'} c={fg} style={s.buttonText}>{label}</Text>
      </>}
    </Pressable>
  )
}

interface IconButtonProps { icon: LucideIcon; label: string; onPress: () => void; tone?: 'light' | 'ink' | 'soft' | 'glass'; badge?: boolean; disabled?: boolean; selected?: boolean; size?: number }
export function IconButton({ icon: Icon, label, onPress, tone = 'light', badge, disabled, selected, size = 48 }: IconButtonProps) {
  const { bg, fg } = BUTTON[tone]
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress}
      hitSlop={Math.max(0, (48 - size) / 2)}
      style={({ pressed }) => [s.icon, { width: size, height: size, backgroundColor: bg }, tone === 'light' && s.outlined, pressed && s.pressed, disabled && s.disabled]}
    >
      <Icon size={size >= 44 ? 20 : 17} color={fg} strokeWidth={2.2} />
      {badge && <View style={[s.badge, { backgroundColor: color.focus }]} />}
    </Pressable>
  )
}

interface CardProps extends ViewProps { tone?: Tone; onPress?: () => void; label?: string; children: ReactNode }
export function Card({ tone = 'white', onPress, label, style, children, ...rest }: CardProps) {
  const look = [s.card, { backgroundColor: toneColor[tone] }, tone === 'white' && s.outlined, style]
  if (!onPress) return <View style={look} {...rest}>{children}</View>
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look, pressed && s.pressed]}>{children}</Pressable>
}

export function Tag({ label, tone, icon: Icon }: { label: string; tone?: Tone; icon?: LucideIcon }) {
  const fg = tone === 'ink' ? color.white : tone === 'danger' ? color.danger : color.ink
  return (
    <View style={[s.tag, { backgroundColor: tone ? toneColor[tone] : 'rgba(255,255,255,0.6)' }]}>
      {Icon && <Icon size={13} color={fg} strokeWidth={2.6} />}
      <Text v="tiny" c={fg}>{label}</Text>
    </View>
  )
}

const avatarColors = () => [color.lav, color.sun, color.sky, color.rose, color.mint, color.lemon]
/** Initials on a palette colour that stays the same for a person. No route stores photos yet. */
/** The profile photo. Without one, or while it loads, the initials. */
export function Avatar({ name, url, size = 44, ring }: { name: string | null; url: string | null | undefined; size?: number; ring?: boolean }) {
  const n = [...(name ?? '?')].reduce((a, ch) => a + ch.charCodeAt(0), 0)
  return (
    <View importantForAccessibility="no" accessibilityElementsHidden style={[s.avatar, { width: size, height: size, backgroundColor: avatarColors()[n % 6] }, ring && s.ring]}>
      <Text v="label" allowFontScaling={false} style={{ fontSize: size * 0.36, lineHeight: size * 0.46 }}>{initials(name)}</Text>
      {!!url && <Image source={url} recyclingKey={url} contentFit="cover" transition={150} style={StyleSheet.absoluteFill} />}
    </View>
  )
}

interface RowProps { title: string; sub?: string | null; left?: ReactNode; right?: ReactNode; /** Buttons of their own. They sit beside the pressable part, never inside it. */ actions?: ReactNode; onPress?: () => void; tone?: Tone; chevron?: boolean; disabled?: boolean; selected?: boolean }
/** A pill-shaped list row. */
export function Row({ title, sub, left, right, actions, onPress, tone = 'white', chevron = !!onPress, disabled, selected }: RowProps) {
  const ink = tone === 'ink'
  const body = <>
    {left}
    <View style={s.rowText}>
      <Text v="strong" c={ink ? color.white : color.ink}>{title}</Text>
      {!!sub && <Text v="small" c={ink ? color.onInkSoft : tone === 'white' ? color.mute : color.inkSoft}>{sub}</Text>}
    </View>
    {right && <View>{right}</View>}
    {chevron && <ChevronRight size={20} color={ink ? color.white : color.mute} />}
  </>
  const look = [s.row, { backgroundColor: toneColor[tone] }, tone === 'white' && s.outlined, !left && s.rowNoLeft]
  if (!onPress) return <View style={look}>{body}{actions}</View>
  if (actions) {
    return (
      <View style={look}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.rowMain, pressed && s.pressed, disabled && s.disabled]}>{body}</Pressable>
        {actions}
      </View>
    )
  }
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress} style={({ pressed }) => [look, pressed && s.pressed, disabled && s.disabled]}>{body}</Pressable>
}
/** Round icon for the left side of a row. */
export const RowIcon = ({ icon: Icon, tone = 'app' }: { icon: LucideIcon; tone?: Tone }) => (
  <View style={[s.rowIcon, { backgroundColor: toneColor[tone] }]}><Icon size={20} color={tone === 'ink' ? color.white : color.ink} strokeWidth={2.2} /></View>
)

export function Section({ title, action, children, style }: { title?: string; action?: { label: string; onPress: () => void }; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: space.m }, style]}>
      {!!title && (
        <View style={s.sectionHead}>
          <Text v="heading" style={{ flex: 1 }}>{title}</Text>
          {action && <Pressable accessibilityRole="link" onPress={action.onPress} hitSlop={14}><Text v="label" c={color.mute}>{action.label}</Text></Pressable>}
        </View>
      )}
      {children}
    </View>
  )
}

/** A number with its name. */
export function Stat({ value, label, tone = 'white', icon: Icon, onPress, narrow }: { value: string; label: string; tone?: Tone; icon?: LucideIcon; onPress?: () => void; /** Three in a row. */ narrow?: boolean }) {
  return (
    <Card tone={tone} style={[s.stat, narrow && s.narrow]} onPress={onPress} label={`${label}: ${value}`}>
      <View style={s.statValue}>{Icon && <Icon size={20} color={tone === 'ink' ? color.white : color.ink} strokeWidth={2.4} />}<Text v="title" num c={tone === 'ink' ? color.white : color.ink} style={{ fontSize: 25 }}>{value}</Text></View>
      <Text v="small" c={tone === 'ink' ? color.onInkSoft : tone === 'white' ? color.mute : color.inkSoft}>{label}</Text>
    </Card>
  )
}

export const Split = ({ children }: { children: ReactNode }) => <View style={s.split}>{children}</View>

export function Detail({ label, value }: { label: string; value: string }) {
  return <View style={s.detail}><Text v="small" c={color.mute} style={{ flexShrink: 0 }}>{label}</Text><Text v="label" num style={s.detailValue}>{value}</Text></View>
}

const s = StyleSheet.create({
  button: { minHeight: 52, paddingHorizontal: 24, paddingVertical: 10, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonSmall: { minHeight: 42, paddingHorizontal: 16, paddingVertical: 8, gap: 6 },
  buttonText: { textAlign: 'center', flexShrink: 1 },
  outlined: { borderWidth: 1, borderColor: color.line },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
  disabled: { opacity: 0.45 },
  icon: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 11, right: 11, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: color.white },
  card: { borderRadius: radius.card, padding: space.xl },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 4 },
  avatar: { borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderColor: color.white },
  row: { minHeight: 64, borderRadius: 32, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingLeft: 10, paddingRight: 18 },
  rowMain: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowNoLeft: { paddingLeft: 22 },
  rowText: { flex: 1, minWidth: 0 },
  rowIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  stat: { flex: 1, minWidth: 130, padding: space.l, gap: 2 },
  narrow: { minWidth: 96, padding: 14 },
  statValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  split: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: space.l, paddingVertical: 5 },
  detailValue: { flex: 1, textAlign: 'right' },
})
