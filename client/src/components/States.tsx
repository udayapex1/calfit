import type { UseQueryResult } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react-native'
import { CloudOff, TriangleAlert } from 'lucide-react-native'
import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'

import { errorText, NetworkError } from '@/api/errors'
import { color, radius, space, type Tone } from '@/theme'

import { Text } from './Text'
import { Button, Card, RowIcon } from './ui'

/** Placeholder rows. */
export function Loading({ rows = 4, height = 64 }: { rows?: number; height?: number }) {
  const still = useReducedMotion()
  const o = useSharedValue(1)
  useEffect(() => { if (!still) o.value = withRepeat(withTiming(0.45, { duration: 750 }), -1, true) }, [still, o])
  const pulse = useAnimatedStyle(() => ({ opacity: o.value }))
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ gap: space.s }}>
      {Array.from({ length: rows }, (_, i) => <Animated.View key={i} style={[s.bone, { height }, pulse]} />)}
    </View>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => unknown }) {
  return (
    <Card style={s.center}>
      <RowIcon icon={error instanceof NetworkError ? CloudOff : TriangleAlert} tone="danger" />
      <Text center accessibilityLiveRegion="polite">{errorText(error)}</Text>
      {onRetry && <Button small label="Try again" onPress={() => void onRetry()} />}
    </Card>
  )
}

export interface EmptyProps { icon: LucideIcon; title: string; text?: string; tone?: Tone; action?: { label: string; onPress: () => void; disabled?: boolean } }
export function Empty({ icon, title, text, tone = 'sky', action }: EmptyProps) {
  return (
    <Card tone={tone} style={s.center}>
      <RowIcon icon={icon} tone="white" />
      <Text v="heading" center>{title}</Text>
      {!!text && <Text center c={color.inkSoft}>{text}</Text>}
      {action && <Button small label={action.label} onPress={action.onPress} disabled={action.disabled} />}
    </Card>
  )
}

/** Shows the data of a query, or its loading or error state. Old data stays on screen when a reload fails. */
export function Loaded<T>({ query, children, rows, height }: { query: Pick<UseQueryResult<T>, 'data' | 'error' | 'refetch'>; children: (data: T) => ReactNode; rows?: number; height?: number }) {
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.error) return <ErrorState error={query.error} onRetry={query.refetch} />
  return <Loading rows={rows} height={height} />
}

const s = StyleSheet.create({
  bone: { backgroundColor: '#E6E6E6', borderRadius: radius.card },
  center: { alignItems: 'center', gap: space.m, paddingVertical: space.xxl },
})
