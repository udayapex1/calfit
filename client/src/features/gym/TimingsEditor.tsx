import { Plus, X } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { WEEKDAYS, type Timings, type Weekday } from '@/api/types'
import { Field } from '@/components/Form'
import { Sheet } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button, IconButton, Row } from '@/components/ui'
import { color } from '@/theme'

import { DAY_NAME, maskTime, periodsProblem, periodsText, type Period } from './timings'

export function TimingsEditor({ value, onChange }: { value: Timings; onChange: (t: Timings) => void }) {
  const [day, setDay] = useState<Weekday | null>(null)
  const [draft, setDraft] = useState<Period[]>([])
  const [problem, setProblem] = useState<string>()
  const open = (d: Weekday) => { setDay(d); setDraft(value[d]?.length ? (value[d] as Period[]) : [['06:00', '22:00']]); setProblem(undefined) }
  const edit = (i: number, side: 0 | 1, text: string) => { setProblem(undefined); setDraft(draft.map((p, j) => (j === i ? (side ? [p[0], maskTime(text)] : [maskTime(text), p[1]]) : p))) }
  const save = (days: readonly Weekday[]) => {
    const found = periodsProblem(draft)
    if (found) return setProblem(found)
    onChange({ ...value, ...Object.fromEntries(days.map((d) => [d, draft])) })
    setDay(null)
  }
  return (
    <View style={{ gap: 8 }}>
      {WEEKDAYS.map((d) => <Row key={d} title={DAY_NAME[d]} sub={periodsText(value[d])} onPress={() => open(d)} />)}
      <Sheet open={!!day} onClose={() => setDay(null)} title={day ? DAY_NAME[day] : ''}>
        {draft.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Field label="Opens" value={p[0]} onChangeText={(t) => edit(i, 0, t)} keyboardType="number-pad" maxLength={5} /></View>
            <View style={{ flex: 1 }}><Field label="Closes" value={p[1]} onChangeText={(t) => edit(i, 1, t)} keyboardType="number-pad" maxLength={5} /></View>
            <IconButton icon={X} label="Remove this period" onPress={() => setDraft(draft.filter((_, j) => j !== i))} />
          </View>
        ))}
        {!draft.length && <Text c={color.mute}>Closed on this day.</Text>}
        {!!problem && <Text v="small" c={color.danger} accessibilityLiveRegion="polite">{problem}</Text>}
        {draft.length < 4 && <Button small variant="light" icon={Plus} label="Add a period" onPress={() => setDraft([...draft, ['', '']])} />}
        <View style={{ gap: 8 }}>
          <Button label="Save" onPress={() => day && save([day])} />
          <Button label="Use for every day" variant="light" onPress={() => save(WEEKDAYS)} />
        </View>
      </Sheet>
    </View>
  )
}
