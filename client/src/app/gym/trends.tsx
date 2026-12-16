import { useState } from 'react'

import { useTrends } from '@/api/gyms'
import type { TrendMonth } from '@/api/types'
import { BarChart } from '@/components/BarChart'
import { Chips } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { monthShort, monthTitle } from '@/lib/dates'
import { plural, rupees, rupeesShort } from '@/lib/format'
import { useGymId } from '@/state/current'

const sum = (m: TrendMonth[], f: (x: TrendMonth) => number) => m.reduce((a, x) => a + f(x), 0)

export default function TrendsScreen() {
  const [months, setMonths] = useState<6 | 12>(6)
  const query = useTrends(useGymId(), months)
  // Three measures with different units, so three charts rather than one with two scales.
  const chart = (title: string, data: TrendMonth[], value: (m: TrendMonth) => number, shown: (n: number) => string, summary: string, detail: (n: number) => string) => (
    <Card style={{ gap: 10 }}>
      <Text v="heading">{title}</Text>
      <BarChart height={110} summary={summary} data={data.map((m) => ({ key: m.month, label: data.length > 6 ? monthShort(m.month).slice(0, 1) : monthShort(m.month), value: value(m), shown: shown(value(m)), detail: `${monthTitle(m.month)}: ${detail(value(m))}` }))} />
    </Card>
  )
  return (
    <Screen back title="Trends" sub="By month, up to today" refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Chips wrap label="Period" value={months} onChange={setMonths} options={[{ value: 6, label: '6 months' }, { value: 12, label: '12 months' }]} />
      <Loaded query={query} rows={3} height={200}>
        {({ months: m }) => <>
          {chart('Fees collected', m, (x) => x.collected, (n) => rupeesShort(n).replace('₹', ''), `${rupees(sum(m, (x) => x.collected))} in ${m.length} months`, rupees)}
          {chart('Members joined', m, (x) => x.joined, String, `${plural(sum(m, (x) => x.joined), 'person', 'people')} joined in ${m.length} months`, (n) => `${n} joined`)}
          {chart('Members left', m, (x) => x.left, String, `${plural(sum(m, (x) => x.left), 'person', 'people')} left in ${m.length} months`, (n) => `${n} left`)}
        </>}
      </Loaded>
    </Screen>
  )
}
