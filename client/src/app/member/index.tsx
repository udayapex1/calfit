import { router } from 'expo-router'
import { Check, IndianRupee, Pin, ScanLine, Share2 } from 'lucide-react-native'
import { View } from 'react-native'

import { useStreak } from '@/api/check-ins'
import { useMyFees } from '@/api/fees'
import { useBroadcasts } from '@/api/notices'
import { queryClient } from '@/api/query'
import { useMyPlans } from '@/api/training'
import { Prop } from '@/components/Brand'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon, Section } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { GymHeader } from '@/features/gym/GymHeader'
import { PushCard } from '@/features/member/PushCard'
import { Week } from '@/features/member/Week'
import { LogCard } from '@/features/training/LogCard'
import { PlanCard } from '@/features/training/PlanCard'
import { formatDay } from '@/lib/dates'
import { rupees } from '@/lib/format'
import { streakLine } from '@/lib/streak'
import { useAccess, useGymId } from '@/state/current'
import { color } from '@/theme'

export default function MemberHome() {
  const gymId = useGymId()
  const access = useAccess()
  const streak = useStreak()
  const plans = useMyPlans('ACTIVE')
  const pinned = useBroadcasts(gymId, true)
  const fees = useMyFees(gymId)
  const owed = fees.data?.filter((f) => f.balance > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
  const reload = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['gym', gymId] }), ...['me', 'me-streak', 'me-check-ins', 'me-plans', 'me-fitness', 'me-notifications'].map((k) => queryClient.invalidateQueries({ queryKey: [k] }))])
  return (
    <Screen refreshing={streak.isRefetching} onRefresh={() => void reload()}>
      <GymHeader />
      <AccessBanner />
      <Loaded query={streak} rows={1} height={230}>
        {(s) => (
          <Card tone="lav" style={{ borderRadius: 36, padding: 24, overflow: 'hidden', minHeight: 230, gap: 4 }}>
            <Prop kind="ring" paint="orange" size={104} rotate={14} style={{ right: 4, top: 14 }} />
            <Prop kind="bell" paint="slate" size={76} rotate={-12} delay={700} style={{ right: 78, top: 64 }} />
            <Text v="label">Your streak</Text>
            <Text v="hero" num style={{ fontSize: 72, lineHeight: 74 }} accessibilityLabel={`${s.currentStreak} day streak`}>{s.currentStreak}</Text>
            <Text v="strong" style={{ paddingRight: 110 }}>{streakLine(s)}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              {s.checkedInToday
                ? <><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}><Check size={20} color={color.ink} strokeWidth={3} /><Text v="strong">Checked in</Text></View><Button label="Share" icon={Share2} onPress={() => router.push('/share')} /></>
                : <Button label="Check in" icon={ScanLine} disabled={access.state === 'SUSPENDED'} onPress={() => router.push('/check-in')} style={{ flex: 1 }} />}
            </View>
          </Card>
        )}
      </Loaded>
      <Week />
      <LogCard />
      <PushCard />
      {owed && <Row tone={owed.status === 'OVERDUE' ? 'danger' : 'lemon'} left={<RowIcon icon={IndianRupee} tone="white" />} title={`${rupees(owed.balance)} ${owed.status === 'OVERDUE' ? 'overdue' : 'to pay'}`} sub={`${owed.plan?.name ?? 'Fee'}, due ${formatDay(owed.dueDate)}. Pay at the front desk.`} onPress={() => router.push('/my-fees')} />}
      {pinned.items.length > 0 && (
        <Section title="Pinned" action={{ label: 'All notices', onPress: () => router.navigate('/member/notices') }}>
          {pinned.items.map((b) => <Card key={b.broadcastId} style={{ gap: 4 }}><View style={{ flexDirection: 'row', gap: 8 }}><Pin size={17} color={color.ink} /><Text v="strong" style={{ flex: 1 }}>{b.title}</Text></View><Text v="small" c={color.mute} numberOfLines={3}>{b.body}</Text></Card>)}
        </Section>
      )}
      {plans.items.length > 0 && <Section title="Your plans">{plans.items.map((p) => <PlanCard key={p.assignmentId} plan={p} />)}</Section>}
    </Screen>
  )
}
