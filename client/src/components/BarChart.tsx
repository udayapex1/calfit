import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { color, space } from '@/theme'

import { Text } from './Text'

export interface BarDatum { key: string; label: string; value: number; /** Text above the bar. */ shown: string; /** Full sentence for the line above the chart and for screen readers. */ detail: string }

/**
 * One series of bars. Every bar has its value above it, so the fill colour carries no meaning on its own;
 * the last bar (today or this month) is Ink. Tapping a bar spells it out.
 */
export function BarChart({ data, height = 128, summary }: { data: BarDatum[]; height?: number; summary: string }) {
  const [picked, setPicked] = useState<string | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))
  const current = data.find((d) => d.key === picked)
  return (
    <View accessibilityLabel={summary} style={{ gap: space.s }}>
      <Text v="small" c={color.mute}>{current?.detail ?? summary}</Text>
      <View style={s.plot}>
        {data.map((d, i) => {
          const last = i === data.length - 1
          return (
            <Pressable key={d.key} accessibilityRole="button" accessibilityLabel={d.detail} accessibilityState={{ selected: picked === d.key }} onPress={() => setPicked(picked === d.key ? null : d.key)} style={[s.column, { height: height + 44 }]}>
              <Text v="tiny" num numberOfLines={1} allowFontScaling={false}>{d.shown}</Text>
              <View style={[s.bar, { height: Math.max(3, (Math.max(0, d.value) / max) * height) }, last && { backgroundColor: color.ink }, picked === d.key && s.picked]} />
              <Text v="tiny" c={last ? color.ink : color.mute} allowFontScaling={false}>{d.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  bar: { width: '58%', maxWidth: 34, backgroundColor: color.violet, borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  picked: { backgroundColor: color.focus },
})
