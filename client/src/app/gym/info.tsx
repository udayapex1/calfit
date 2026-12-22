import { CalendarOff } from 'lucide-react-native'

import { useGym, useHolidays } from '@/api/gyms'
import { WEEKDAYS } from '@/api/types'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Card, Detail, Row, RowIcon, Section } from '@/components/ui'
import { GymGallery } from '@/features/gym/GymPhotos'
import { DAY_NAME, periodsText } from '@/features/gym/timings'
import { relativeDay, todayIST } from '@/lib/dates'
import { useGymId } from '@/state/current'
import { color } from '@/theme'

/** What members and trainers can see about the gym. */
export default function GymInfo() {
  const gymId = useGymId()
  const query = useGym(gymId)
  const holidays = useHolidays(gymId, todayIST())
  return (
    <Screen back title={query.data?.name ?? 'Your gym'} refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); void holidays.refetch() }}>
      <Loaded query={query}>
        {(g) => <>
          <GymGallery photos={g.photos ?? []} />
          {!!g.description && <Text>{g.description}</Text>}
          <Card><Text v="label">Address</Text><Text>{[g.address, g.city, g.state, g.pincode].filter(Boolean).join(', ') || 'Not added yet'}</Text></Card>
          {g.timings && Object.keys(g.timings).length > 0 && <Section title="Opening hours"><Card>{WEEKDAYS.map((d) => <Detail key={d} label={DAY_NAME[d]} value={periodsText(g.timings?.[d])} />)}</Card></Section>}
        </>}
      </Loaded>
      <Section title="Upcoming holidays">
        <Loaded query={holidays} rows={1}>
          {({ items }) => items.length ? <>{items.map((h) => <Row key={h.id} left={<RowIcon icon={CalendarOff} tone="sky" />} title={relativeDay(h.date)} sub={h.reason} />)}<Text v="small" c={color.mute}>A holiday does not break your streak when every gym you belong to is closed.</Text></> : <Text c={color.mute}>No holidays planned.</Text>}
        </Loaded>
      </Section>
    </Screen>
  )
}
