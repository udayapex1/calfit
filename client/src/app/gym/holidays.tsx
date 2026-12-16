import { CalendarOff, Plus, Trash2 } from 'lucide-react-native'
import { useState } from 'react'

import { errorText, hasCode } from '@/api/errors'
import { useAddHoliday, useHolidays, useRemoveHoliday } from '@/api/gyms'
import type { Holiday } from '@/api/types'
import { DateField } from '@/components/DateField'
import { Field } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Confirm, Sheet } from '@/components/Sheet'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, IconButton, Row, RowIcon } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { addDays, relativeDay, todayIST } from '@/lib/dates'
import { useAccess, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function Holidays() {
  const gymId = useGymId()
  const { canWrite } = useAccess()
  const today = todayIST()
  const query = useHolidays(gymId, today)
  const [adding, setAdding] = useState(false)
  const [date, setDate] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<string>()
  const [removing, setRemoving] = useState<Holiday | null>(null)
  const add = useAddHoliday(gymId, {
    onDone: () => { setAdding(false); setDate(null); setReason(''); toast('Holiday added') },
    onFail: (e) => { if (hasCode(e, 'HOLIDAY_EXISTS', 'HOLIDAY_DATE_INVALID')) { setProblem(errorText(e)); return true } },
  })
  const remove = useRemoveHoliday(gymId, () => { setRemoving(null); toast('Holiday removed') })
  const submit = () => { if (!date) return setProblem('Choose the day.'); add.mutate({ date, ...(reason.trim() ? { reason: reason.trim() } : {}) }) }
  return <>
    <Screen back title="Holidays" sub="Closed days do not break your members' streaks." refreshing={query.isRefetching} onRefresh={() => void query.refetch()} footer={<WriteButton label="Add a holiday" icon={Plus} onPress={() => { setProblem(undefined); setAdding(true) }} />}>
      <AccessBanner />
      <Loaded query={query}>
        {({ items }) => items.length
          ? <>{items.map((h) => <Row key={h.id} left={<RowIcon icon={CalendarOff} tone="sky" />} title={relativeDay(h.date)} sub={h.reason} right={h.date > today ? <IconButton icon={Trash2} size={42} tone="soft" label={`Remove holiday on ${relativeDay(h.date)}`} disabled={!canWrite} onPress={() => setRemoving(h)} /> : <Text v="small" c={color.mute}>Final</Text>} />)}</>
          : <Empty icon={CalendarOff} title="No holidays planned" text="Add a closed day before it starts, so nobody loses a streak." />}
      </Loaded>
    </Screen>
    <Sheet open={adding} onClose={() => setAdding(false)} title="Add a holiday">
      <DateField label="Closed on" required value={date} min={today} max={addDays(today, 365)} error={problem} onChange={(d) => { setDate(d); setProblem(undefined) }} />
      <Field label="Reason" value={reason} onChangeText={setReason} maxLength={100} placeholder="Diwali" hint="Optional. Members see it." />
      {date === today && <Text v="small" c={color.mute}>A holiday for today cannot be removed afterwards.</Text>}
      <Button label="Add holiday" busy={add.isPending} onPress={submit} />
    </Sheet>
    <Confirm open={!!removing} onClose={() => setRemoving(null)} title="Remove this holiday?" text={removing ? `${relativeDay(removing.date)} counts as a normal day again.` : ''} action="Remove" danger busy={remove.isPending} onConfirm={() => removing && remove.mutate(removing.id)} />
  </>
}
