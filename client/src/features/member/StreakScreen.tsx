import { router } from 'expo-router'
import { CalendarX2, Flame, Pause, ScanLine, Share2, Swords, UserCheck } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMyCheckIns, useStreak } from '@/api/check-ins'
import { useEndPause, usePause } from '@/api/together'
import type { Streak } from '@/api/types'
import { Chips } from '@/components/Form'
import { Medal } from '@/components/Medal'
import { Sheet } from '@/components/Sheet'
import { ListScreen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Section, Split, Stat, Tag } from '@/components/ui'
import { dayOf, formatDay, formatTime, relativeDay } from '@/lib/dates'
import { plural } from '@/lib/format'
import { BADGE_STEPS } from '@/lib/streak'
import { color, space } from '@/theme'

import { Week } from './Week'

export function StreakScreen({ back }: { back?: boolean }) {
  const streak = useStreak()
  const history = useMyCheckIns()
  return (
    <ListScreen
      back={back} title="Your streak" right={<IconButton icon={Share2} label="Share your streak" onPress={() => router.push('/share')} />}
      list={{ ...history, refetch: async (o) => { void streak.refetch(); return history.refetch(o) } }}
      keyOf={(c) => c.checkInId}
      empty={{ icon: ScanLine, title: 'No check-ins yet', text: 'Your check-ins at every gym show up here.', action: { label: 'Check in', onPress: () => router.push('/check-in') } }}
      top={<>
        <Loaded query={streak} rows={2} height={90}>
          {(s) => <>
            <Split>
              <Stat narrow tone="lav" value={String(s.currentStreak)} label="Current" />
              <Stat narrow value={String(s.longestStreak)} label="Longest" />
              <Stat narrow value={String(s.totalCheckIns)} label="Check-ins" />
            </Split>
            <Week />
            <PauseCard s={s} />
            <Section>
              <Row left={<RowIcon icon={Flame} tone="sun" />} title="Streaks together" sub="Check in on the same day as a friend" onPress={() => router.push('/buddies')} />
              <Row left={<RowIcon icon={Swords} tone="sky" />} title="Challenges" sub="Most check-ins or the best lift" onPress={() => router.push('/challenges')} />
            </Section>
            <Card style={{ gap: space.m }}>
              <Text v="heading">Badges</Text>
              {s.nextBadge && <View style={{ gap: 6 }}>
                <Text v="small" c={color.mute}>{plural(s.nextBadge.daysToGo, 'more day', 'more days')} to the {s.nextBadge.name} badge</Text>
                <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: s.nextBadge.threshold, now: s.nextBadge.threshold - s.nextBadge.daysToGo }} style={st.track}><View style={[st.fill, { width: `${Math.max(3, ((s.nextBadge.threshold - s.nextBadge.daysToGo) / s.nextBadge.threshold) * 100)}%` }]} /></View>
              </View>}
              <View style={st.badges}>
                {BADGE_STEPS.map((n) => {
                  const got = s.badges.find((b) => b.threshold === n)
                  return (
                    <View key={n} accessible accessibilityLabel={got ? `${got.name}, earned ${formatDay(dayOf(got.awardedAt))}` : `${n} days, not earned yet`} style={st.badge}>
                      <Medal days={n} size={64} locked={!got} />
                      <Text v="tiny" allowFontScaling={false} numberOfLines={1} c={got ? color.ink : color.mute}>{got?.name ?? `${n} days`}</Text>
                    </View>
                  )
                })}
              </View>
            </Card>
          </>}
        </Loaded>
        <Text v="heading">Check-ins</Text>
      </>}
      row={(c) => <Row left={<RowIcon icon={c.voided ? CalendarX2 : c.source === 'QR' ? ScanLine : UserCheck} tone={c.voided ? 'app' : 'mint'} />} title={relativeDay(c.date)} sub={`${formatTime(c.checkedInAt)} · ${c.gymName}`} right={c.voided ? <Tag tone="danger" label="Cancelled" /> : c.source === 'MANUAL' ? <Tag tone="app" label="Front desk" /> : undefined} />}
      footer={back ? <Button label="Check in" icon={ScanLine} onPress={() => router.push('/check-in')} /> : undefined}
    />
  )
}

const PAUSE_DAYS = [1, 2, 3, 5, 7].map((n) => ({ value: n, label: plural(n, 'day') }))

/** Sick or away: a pause keeps the streak without check-ins, up to 7 days a month. */
function PauseCard({ s }: { s: Streak }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(3)
  const pause = usePause(() => setOpen(false))
  const end = useEndPause()
  const p = s.pause
  if (p) {
    return <Row tone="sky" left={<RowIcon icon={Pause} tone="white" />} title={p.active ? `Paused until ${formatDay(p.endDate)}` : `Pause from ${formatDay(p.startDate)}`}
      sub={p.active ? 'Your streak is safe. Check in any time.' : `Until ${formatDay(p.endDate)}`}
      actions={<Button small variant="light" label="End pause" busy={end.isPending} onPress={() => end.mutate()} />} />
  }
  if (s.status !== 'ALIVE' && s.status !== 'CHECKED_IN_TODAY') return null
  const max = Math.min(7, s.pauseDaysLeft)
  return <>
    <Row left={<RowIcon icon={Pause} />} title="Pause your streak" sub={max > 0 ? `Sick or away? ${plural(s.pauseDaysLeft, 'day')} left this month.` : 'No pause days left this month.'} disabled={max === 0} onPress={max > 0 ? () => { setDays(Math.min(days, max)); setOpen(true) } : undefined} />
    <Sheet open={open} onClose={() => setOpen(false)} title="Pause your streak">
      <Text c={color.mute}>{s.checkedInToday ? 'The pause starts tomorrow.' : 'The pause starts today.'} Paused days do not count, and do not break your streak. You can end it early.</Text>
      <Chips wrap label="How long" options={PAUSE_DAYS.filter((o) => o.value <= max)} value={days} onChange={setDays} />
      <Button label={`Pause for ${plural(days, 'day')}`} icon={Pause} busy={pause.isPending} onPress={() => pause.mutate(days)} />
    </Sheet>
  </>
}

const st = StyleSheet.create({
  track: { height: 10, borderRadius: 5, backgroundColor: color.inkWash, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: color.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  badge: { width: 78, alignItems: 'center', gap: 2 },
})
