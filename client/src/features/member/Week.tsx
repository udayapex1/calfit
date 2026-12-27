import { Check, Minus, Moon, PartyPopper, type LucideIcon } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useMyCheckIns, useStreak } from '@/api/check-ins'
import { useSharedHolidays } from '@/api/gyms'
import { Text } from '@/components/Text'
import { Card } from '@/components/ui'
import { addDays, dayNumber, formatDay, todayIST, weekday } from '@/lib/dates'
import { lastSevenDays, type DayState } from '@/lib/streak'
import { color, radius, space } from '@/theme'

const LOOK: Record<DayState, { bg: string; icon?: LucideIcon; word: string }> = {
  DONE: { bg: color.mint, icon: Check, word: 'checked in' },
  REST: { get bg() { return color.lav }, icon: Moon, word: 'rest day, forgiven' },
  HOLIDAY: { bg: color.sky, icon: PartyPopper, word: 'gym holiday' },
  MISSED: { bg: 'transparent', icon: Minus, word: 'missed' },
  TODAY: { bg: color.lemon, word: 'today, not checked in yet' },
  BEFORE: { bg: 'transparent', word: 'before your first check-in' },
}

/** The rolling 7 days: check-ins, the forgiven rest day and gym holidays. */
export function Week() {
  const { data: me } = useMe()
  const { data: streak } = useStreak()
  const history = useMyCheckIns()
  const today = todayIST()
  const gymIds = [...new Set(me?.gyms.filter((g) => g.role === 'MEMBER' && g.status === 'ACTIVE').map((g) => g.gymId))]
  const holidays = useSharedHolidays(gymIds, addDays(today, -6))
  if (!streak || !history.first) return null

  const days = lastSevenDays(new Set(history.items.filter((c) => !c.voided).map((c) => c.date)), streak, new Set(holidays), today)
  const done = days.filter((d) => d.state === 'DONE').length
  const { enabled, pending, availableFrom } = streak.restDay
  const rest = !enabled ? null : pending ? 'Your rest day covers the day you missed. Check in today.' : availableFrom && availableFrom > today ? `Next rest day from ${formatDay(availableFrom)}.` : 'You can miss 1 day this week and keep your streak.'
  return (
    <Card style={{ gap: space.m }}>
      <View style={s.head}><Text v="heading" style={{ flex: 1 }}>Last 7 days</Text><Text v="strong" num>{done} of 7</Text></View>
      <View style={s.days}>
        {days.map(({ date, state }) => {
          const { bg, icon: Icon, word } = LOOK[state]
          return (
            <View key={date} accessible accessibilityLabel={`${weekday(date)} ${formatDay(date)}: ${word}`} style={s.day}>
              <Text v="tiny" c={date === today ? color.ink : color.mute} allowFontScaling={false}>{weekday(date)}</Text>
              <View style={[s.dot, { backgroundColor: bg }, (state === 'MISSED' || state === 'BEFORE') && s.hollow]}>
                {Icon ? <Icon size={18} color={state === 'MISSED' ? color.mute : color.ink} strokeWidth={2.6} /> : <Text v="label" num allowFontScaling={false} c={state === 'BEFORE' ? color.mute : color.ink}>{dayNumber(date)}</Text>}
              </View>
            </View>
          )
        })}
      </View>
      {rest && <Text v="small" c={color.mute}>{rest}</Text>}
    </Card>
  )
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  days: { flexDirection: 'row', gap: 5 },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  dot: { width: '100%', maxWidth: 46, aspectRatio: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  hollow: { borderWidth: 1.5, borderColor: color.line },
})
