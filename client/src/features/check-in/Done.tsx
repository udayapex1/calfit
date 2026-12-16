import { router } from 'expo-router'
import { Award, Share2 } from 'lucide-react-native'
import { View } from 'react-native'

import type { Badge, CheckIn, Streak } from '@/api/types'
import { Prop } from '@/components/Brand'
import { Confetti } from '@/components/Confetti'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon } from '@/components/ui'
import { formatTime } from '@/lib/dates'
import { plural } from '@/lib/format'
import { streakLine } from '@/lib/streak'
import { color } from '@/theme'

/** After a check-in, or when today's check-in was already there. `checkIn` is set only for a new one. */
export function Done({ streak, newBadges, checkIn }: { streak: Streak; newBadges: Badge[]; checkIn?: CheckIn }) {
  const badge = newBadges[newBadges.length - 1]
  return (
    <View style={{ flex: 1 }}>
      <Screen footer={<><Button label="Share" icon={Share2} variant="lemon" onPress={() => router.replace({ pathname: '/share', params: badge ? { badge: badge.code } : {} })} /><Button label="Done" onPress={goBack} /></>}>
        <Card tone="mint" style={{ borderRadius: 36, padding: 26, minHeight: 340, justifyContent: 'flex-end', overflow: 'hidden' }}>
          <Prop kind="bell" paint="violet" size={130} rotate={12} style={{ right: 12, top: 18 }} />
          <Prop kind="ring" paint="yellow" size={82} rotate={-14} delay={600} style={{ left: 30, top: 54 }} />
          <Text v="label" accessibilityLiveRegion="assertive">{checkIn ? `Checked in at ${formatTime(checkIn.checkedInAt)}` : 'You are already checked in today'}</Text>
          <Text v="hero" num style={{ fontSize: 84, lineHeight: 84 }}>{streak.currentStreak}</Text>
          <Text v="title">day streak</Text>
          <Text c={color.inkSoft} style={{ marginTop: 6 }}>{streakLine(streak)}</Text>
        </Card>
        {newBadges.map((b) => <Row key={b.code} tone="lemon" left={<RowIcon icon={Award} tone="white" />} title={`New badge: ${b.name}`} sub={b.description ?? plural(b.threshold, 'day')} />)}
      </Screen>
      {checkIn && <Confetti />}
    </View>
  )
}
