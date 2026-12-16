import { Text as RNText, type TextProps } from 'react-native'

import { color, type } from '@/theme'

export type TextVariant = keyof typeof type
interface Props extends TextProps { v?: TextVariant; c?: string; center?: boolean; /** Digits of equal width, for timers and money. */ num?: boolean }

const HEADS: TextVariant[] = ['hero', 'display', 'title', 'heading']

export function Text({ v = 'body', c = color.ink, center, num, style, ...rest }: Props) {
  const head = HEADS.includes(v)
  return (
    <RNText
      accessibilityRole={head ? 'header' : undefined}
      // Large system text still works; big headlines grow less so they do not push everything off screen.
      maxFontSizeMultiplier={head ? 1.3 : 1.8}
      {...rest}
      style={[type[v], { color: c }, center && { textAlign: 'center' }, num && { fontVariant: ['tabular-nums'] }, style]}
    />
  )
}
