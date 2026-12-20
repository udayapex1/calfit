import { useCallback, useMemo, useRef, useState } from 'react'
import { StyleSheet, View, type FlatListProps, type NativeScrollEvent, type NativeSyntheticEvent, type RefreshControlProps } from 'react-native'
import { FlatList, GestureDetector, GestureHandlerRootView, RefreshControl, usePanGesture, type NativeGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'

const SETTLE = { damping: 26, stiffness: 240, overshootClamping: true } as const
/** A flick reaching the end faster than this (points per ms) bumps past it. */
const FLICK = 0.35

/** Distance shown for a finger `by` points past the end: follows at first, then resists, like iOS. */
export function rubber(by: number, height: number) {
  'worklet'
  if (by <= 0 || height <= 0) return 0
  return height * (1 - 1 / ((by * 0.55) / height + 1))
}

/** The gesture a list part reports on every render. Only a different one may render again, or it never ends. */
function useFound() {
  const [gesture, set] = useState<NativeGesture | null>(null)
  return [gesture, useCallback((g: NativeGesture) => set((was) => (was?.handlerTag === g.handlerTag ? was : g)), [])] as const
}

interface Props<T> extends Omit<FlatListProps<T>, 'refreshControl' | 'CellRendererComponent'> { refresh: RefreshControlProps }

/**
 * Android only: a list whose end pulls past and springs back as on iOS, in place of Android's own stretch.
 * The top keeps pull to refresh. iOS does all this by itself, so it uses the plain FlatList.
 */
export function BounceList<T>({ refresh, ...list }: Props<T>) {
  const still = useReducedMotion()
  const [scroll, foundScroll] = useFound()
  const [refreshing, foundRefresh] = useFound()
  const height = useSharedValue(0)
  const content = useSharedValue(0)
  const offset = useSharedValue(0)
  const pull = useSharedValue(0)
  /** Finger position at which the end was reached, while pulling past it. */
  const from = useSharedValue<number | null>(null)
  const last = useRef({ y: 0, at: 0, dragging: false })

  const pan = usePanGesture({
    enabled: !still,
    // Upward drags only: a downward one belongs to the list and pull to refresh.
    activeOffsetY: -10,
    failOffsetY: 10,
    simultaneousWith: useMemo(() => [scroll, refreshing].filter((g) => g !== null), [scroll, refreshing]),
    onUpdate: (e) => {
      'worklet'
      if (from.value === null) {
        if (offset.value < content.value - height.value - 1) return
        from.value = e.translationY
      }
      const by = from.value - e.translationY
      if (by < 0) from.value = null
      pull.value = rubber(by, height.value)
    },
    onFinalize: () => {
      'worklet'
      from.value = null
      if (pull.value > 0) pull.value = withSpring(0, SETTLE)
    },
  })

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset: { y }, contentSize, layoutMeasurement } = e.nativeEvent
    const end = contentSize.height - layoutMeasurement.height - 1
    const now = performance.now()
    const speed = (y - last.current.y) / Math.max(1, now - last.current.at)
    if (!still && !last.current.dragging && last.current.y < end && y >= end && speed > FLICK) {
      pull.value = withSequence(withTiming(Math.min(44, speed * 16), { duration: 110 }), withSpring(0, SETTLE))
    }
    last.current = { ...last.current, y, at: now }
    offset.value = y
  }

  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: -pull.value }] }))
  return (
    <GestureHandlerRootView style={s.fill}>
      <GestureDetector gesture={pan}>
        <View collapsable={false} style={s.fill}>
          <Animated.View style={[s.fill, moved]}>
            <FlatList
              {...list}
              overScrollMode={still ? 'auto' : 'never'}
              scrollEventThrottle={16}
              onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER={foundScroll}
              onLayout={(e) => { height.value = e.nativeEvent.layout.height }}
              onContentSizeChange={(_, h) => { content.value = h }}
              onScrollBeginDrag={() => { last.current.dragging = true }}
              onScrollEndDrag={() => { last.current.dragging = false }}
              onScroll={onScroll}
              refreshControl={<RefreshControl {...refresh} onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER={foundRefresh} />}
            />
          </Animated.View>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  )
}

const s = StyleSheet.create({ fill: { flex: 1, overflow: 'hidden' } })
