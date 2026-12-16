import { router } from 'expo-router'
import { Award, CalendarX2, Lock, ScanLine, Share2, UserCheck } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'

import { useMyCheckIns, useStreak } from '@/api/check-ins'
import { ListScreen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Split, Stat, Tag } from '@/components/ui'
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
                    <View key={n} accessible accessibilityLabel={got ? `${got.name}, earned ${formatDay(dayOf(got.awardedAt))}` : `${n} days, not earned yet`} style={[st.badge, got ? { backgroundColor: color.lemon } : st.locked]}>
                      {got ? <Award size={20} color={color.ink} /> : <Lock size={16} color={color.mute} />}
                      <Text v="heading" num allowFontScaling={false} c={got ? color.ink : color.mute}>{n}</Text>
                      <Text v="tiny" allowFontScaling={false} c={got ? color.ink : color.mute}>days</Text>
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

const st = StyleSheet.create({
  track: { height: 10, borderRadius: 5, backgroundColor: color.inkWash, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: color.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { width: 72, height: 84, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  locked: { borderWidth: 1.5, borderColor: color.line, borderStyle: 'dashed' },
})
