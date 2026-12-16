import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { addMonths, dayNumber, formatDay, monthGrid, monthTitle, relativeDay, todayIST, weekday } from '@/lib/dates'
import { color, radius, space } from '@/theme'

import { Sheet } from './Sheet'
import { Text } from './Text'
import { Button, IconButton } from './ui'

interface CalendarProps { value: string | null; onPick: (day: string) => void; min?: string; max?: string }
export function Calendar({ value, onPick, min, max }: CalendarProps) {
  const today = todayIST()
  const [month, setMonth] = useState((value ?? (min && today < min ? min : max && today > max ? max : today)).slice(0, 7))
  return (
    <View style={{ gap: space.s }}>
      <View style={s.head}>
        <IconButton icon={ChevronLeft} label="Previous month" size={44} disabled={!!min && month <= min.slice(0, 7)} onPress={() => setMonth(addMonths(month, -1))} />
        <Text v="strong" center style={{ flex: 1 }}>{monthTitle(month)}</Text>
        <IconButton icon={ChevronRight} label="Next month" size={44} disabled={!!max && month >= max.slice(0, 7)} onPress={() => setMonth(addMonths(month, 1))} />
      </View>
      <View style={s.week}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Text key={d} v="tiny" c={color.mute} center allowFontScaling={false} style={s.cell}>{d}</Text>)}</View>
      {monthGrid(month).map((week, i) => (
        <View key={i} style={s.week}>
          {week.map((day, j) => {
            if (!day) return <View key={j} style={s.cell} />
            const off = (!!min && day < min) || (!!max && day > max)
            const on = day === value
            return (
              <Pressable key={j} accessibilityRole="button" accessibilityLabel={`${weekday(day)} ${formatDay(day)}`} accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => onPick(day)} style={({ pressed }) => [s.cell, s.day, on && s.on, !on && day === today && s.today, pressed && { opacity: 0.6 }]}>
                <Text v="label" num allowFontScaling={false} c={on ? color.white : off ? '#A5A5AE' : color.ink}>{dayNumber(day)}</Text>
              </Pressable>
            )
          })}
        </View>
      ))}
    </View>
  )
}

interface DateFieldProps { label: string; value: string | null; onChange: (day: string | null) => void; min?: string; max?: string; optional?: boolean; empty?: string; hint?: string; error?: string; required?: boolean }
export function DateField({ label, value, onChange, min, max, optional, empty = 'Choose a date', hint, error, required }: DateFieldProps) {
  const [open, setOpen] = useState(false)
  const note = error ?? hint
  return (
    <View style={{ gap: 6 }}>
      <Text v="label">{label}{required ? <Text v="label" c={color.danger}> *</Text> : null}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value ? formatDay(value) : empty}`} onPress={() => setOpen(true)} style={({ pressed }) => [s.field, !!error && { borderColor: color.danger }, pressed && { opacity: 0.8 }]}>
        <Text c={value ? color.ink : color.mute} style={{ flex: 1 }}>{value ? relativeDay(value) : empty}</Text>
        <CalendarDays size={20} color={color.mute} />
      </Pressable>
      {!!note && <Text v="small" c={error ? color.danger : color.mute}>{note}</Text>}
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <Calendar value={value} min={min} max={max} onPick={(d) => { onChange(d); setOpen(false) }} />
        {optional && value && <Button label="Clear date" variant="light" onPress={() => { onChange(null); setOpen(false) }} />}
      </Sheet>
    </View>
  )
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1 },
  day: { height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  on: { backgroundColor: color.ink },
  today: { backgroundColor: color.lemon },
  field: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.s, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: space.l },
})
