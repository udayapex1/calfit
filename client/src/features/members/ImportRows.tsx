import type { ImportRow } from '@/api/types'
import { Text } from '@/components/Text'
import { Card, Tag } from '@/components/ui'
import { color, type Tone } from '@/theme'
import { View } from 'react-native'

const OUTCOME: Record<ImportRow['outcome'], { label: string; tone: Tone }> = {
  VALID: { label: 'Ready', tone: 'mint' }, IMPORTED: { label: 'Imported', tone: 'mint' }, INVALID: { label: 'Fix', tone: 'danger' }, DUPLICATE: { label: 'Duplicate', tone: 'sun' }, FAILED: { label: 'Failed', tone: 'danger' },
}
const LIMIT = 60

/** Rows that need attention. The report has row numbers only, never names or phone numbers. */
export function ImportRows({ rows }: { rows: ImportRow[] }) {
  const bad = rows.filter((r) => r.errors?.length || r.outcome === 'DUPLICATE')
  if (!bad.length) return null
  return (
    <View style={{ gap: 8 }}>
      <Text v="heading">Rows to check</Text>
      <Text v="small" c={color.mute}>The numbers match the rows in your spreadsheet.</Text>
      {bad.slice(0, LIMIT).map((r) => (
        <Card key={r.row} style={{ flexDirection: 'row', gap: 12, padding: 14 }}>
          <Text v="strong" num>Row {r.row}</Text>
          <View style={{ flex: 1 }}>{r.errors?.map((e, i) => <Text key={i} v="small">{e.message}</Text>)}{!r.errors?.length && r.duplicateOf && <Text v="small">Same phone number as row {r.duplicateOf}.</Text>}</View>
          <Tag {...OUTCOME[r.outcome]} />
        </Card>
      ))}
      {bad.length > LIMIT && <Text v="small" c={color.mute}>And {bad.length - LIMIT} more. Fix these first, then check the file again.</Text>}
    </View>
  )
}
