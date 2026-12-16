import { View } from 'react-native'

import type { Exercise, Meal } from '@/api/types'
import { Text } from '@/components/Text'
import { Card, Section, Tag } from '@/components/ui'
import { color } from '@/theme'

/** Items under their day label, in the order of the plan. */
export function groupByDay<T extends { dayLabel: string | null }>(items: T[]): { day: string | null; items: T[] }[] {
  const groups = new Map<string | null, T[]>()
  for (const item of items) groups.set(item.dayLabel, [...(groups.get(item.dayLabel) ?? []), item])
  return [...groups].map(([day, list]) => ({ day, items: list }))
}
export const restText = (seconds: number) => (seconds < 60 ? `${seconds} s` : seconds % 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds / 60} min`)
export const macros = (m: Pick<Meal, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>) =>
  [m.calories !== null && `${m.calories} kcal`, m.proteinG !== null && `Protein ${m.proteinG} g`, m.carbsG !== null && `Carbs ${m.carbsG} g`, m.fatG !== null && `Fat ${m.fatG} g`].filter((x): x is string => !!x)

export const Exercises = ({ items }: { items: Exercise[] }) => (
  <>{groupByDay(items).map(({ day, items: list }) => (
    <Section key={day} title={day ?? undefined}>
      {list.map((e, i) => (
        <Card key={i} style={{ flexDirection: 'row', gap: 14, padding: 16 }}>
          <Text v="heading" num c={color.mute} style={{ minWidth: 22 }}>{i + 1}</Text>
          <View style={{ flex: 1, gap: 4 }}>
            <Text v="strong">{e.exerciseName}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Tag tone="sun" label={`${e.sets} × ${e.reps}`} />{e.restSeconds !== null && <Tag tone="app" label={`Rest ${restText(e.restSeconds)}`} />}</View>
            {!!e.notes && <Text v="small" c={color.mute}>{e.notes}</Text>}
          </View>
        </Card>
      ))}
    </Section>
  ))}</>
)

export const Meals = ({ items }: { items: Meal[] }) => (
  <>{groupByDay(items).map(({ day, items: list }) => (
    <Section key={day ?? ''} title={day ?? 'Every day'}>
      {list.map((m, i) => (
        <Card key={i} style={{ gap: 6, padding: 16 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}><Text v="strong" style={{ flex: 1 }}>{m.mealName}</Text>{!!m.timeOfDay && <Text v="label" c={color.mute}>{m.timeOfDay}</Text>}</View>
          <Text>{m.description}</Text>
          {macros(m).length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{macros(m).map((x) => <Tag key={x} tone="app" label={x} />)}</View>}
        </Card>
      ))}
    </Section>
  ))}</>
)
