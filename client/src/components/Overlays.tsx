import { useNetInfo } from '@react-native-community/netinfo'
import { CloudOff } from 'lucide-react-native'
import { useEffect } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeInUp, FadeOutUp, ReduceMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useToast } from '@/state/toast'
import { color, floating, MAX_WIDTH, radius, space } from '@/theme'

import { Text } from './Text'

export function Toasts() {
  const { current, hide } = useToast()
  const { top } = useSafeAreaInsets()
  useEffect(() => {
    if (!current) return
    AccessibilityInfo.announceForAccessibility(current.text)
    const t = setTimeout(hide, Math.max(3500, current.text.length * 65))
    return () => clearTimeout(t)
  }, [current, hide])
  if (!current) return null
  const bad = current.tone === 'error'
  return (
    <View pointerEvents="box-none" style={[s.top, { top: top + space.s }]}>
      <Animated.View key={current.id} entering={FadeInUp.duration(220).reduceMotion(ReduceMotion.System)} exiting={FadeOutUp.duration(150).reduceMotion(ReduceMotion.System)}>
        <Pressable accessibilityRole="button" accessibilityHint="Dismiss" onPress={hide} style={[s.toast, floating, bad && { backgroundColor: color.danger }]}>
          <Text v="label" c={color.white}>{current.text}</Text>
        </Pressable>
      </Animated.View>
    </View>
  )
}

export function OfflineBar() {
  const { isConnected } = useNetInfo()
  const { top } = useSafeAreaInsets()
  if (isConnected !== false) return null
  return (
    <View accessibilityLiveRegion="polite" style={[s.offline, { paddingTop: top + 4 }]}>
      <CloudOff size={15} color={color.ink} /><Text v="tiny">You are offline. Showing what was loaded before.</Text>
    </View>
  )
}

const s = StyleSheet.create({
  top: { position: 'absolute', left: space.l, right: space.l, alignItems: 'center', zIndex: 100 },
  toast: { maxWidth: MAX_WIDTH, backgroundColor: color.ink, borderRadius: radius.card, paddingHorizontal: 20, paddingVertical: 13 },
  offline: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingBottom: 6, paddingHorizontal: space.l, backgroundColor: color.sun },
})
