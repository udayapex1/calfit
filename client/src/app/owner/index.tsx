import { router } from 'expo-router'
import { ChevronRight, Megaphone, Monitor, QrCode, Share2, TrendingUp, UserPlus, UserRoundCheck, type LucideIcon } from 'lucide-react-native'
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native'

import { useDashboard, useGym } from '@/api/gyms'
import { BarChart } from '@/components/BarChart'
import { Prop } from '@/components/Brand'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon, Section, Split, Stat } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { GymHeader } from '@/features/gym/GymHeader'
import { LiftRequestsRow } from '@/features/gym/LiftRequestsRow'
import { PushCard } from '@/features/member/PushCard'
import { formatDay, monthTitle, weekday } from '@/lib/dates'
import { plural, rupees } from '@/lib/format'
import { useAccess, useGymId } from '@/state/current'
import { color } from '@/theme'

const DASHBOARD_URL = 'https://dashboard.calfit.co.in'

const Action = ({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.action, pressed && { opacity: 0.7 }]}>
    <View style={s.actionIcon}><Icon size={21} color={color.ink} strokeWidth={2.2} /></View>
    <Text v="tiny" center>{label}</Text>
  </Pressable>
)

export default function OwnerHome() {
  const gymId = useGymId()
  const { data: gym, refetch } = useGym(gymId)
  const query = useDashboard(gymId)
  const access = useAccess()
  const invite = () => void Share.share({ message: `Join ${gym?.name} on CALFIT. Open the app, choose "Join a gym" and enter the code ${gym?.code}.` })
  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); void refetch() }}>
      <GymHeader />
      <AccessBanner />
      <Row left={<RowIcon icon={Monitor} tone="lav" />} title="Manage your gym on the web" sub="dashboard.calfit.co.in: members, fees, imports and more on a big screen" onPress={() => void Linking.openURL(DASHBOARD_URL)} />
      <Loaded query={query} rows={5} height={120}>
        {(d) => <>
          <Card tone="lav" style={{ borderRadius: 36, padding: 24, overflow: 'hidden', gap: 2 }}>
            <Prop kind="bell" paint="orange" size={112} rotate={12} style={{ right: 4, top: 6 }} />
            <Text v="label">Checked in today</Text>
            <Text v="hero" num style={{ fontSize: 72, lineHeight: 74 }}>{d.attendance.today}</Text>
            <Text v="small" c={color.inkSoft}>of {plural(d.members.active, 'active member')} · {d.attendance.dailyAverage30} a day on average</Text>
            <Button label="Show check-in code" icon={QrCode} disabled={access.state === 'SUSPENDED'} onPress={() => router.push('/gym/qr')} style={{ marginTop: 16 }} />
          </Card>
          {d.members.pendingRequests > 0 && <Row tone="lemon" left={<RowIcon icon={UserRoundCheck} tone="white" />} title={plural(d.members.pendingRequests, 'join request')} sub="Waiting for your approval" onPress={() => router.push('/gym/requests')} />}
          <LiftRequestsRow />
          <Card tone="rose" style={s.actions}>
            <Action icon={UserRoundCheck} label="Mark present" onPress={() => router.navigate('/owner/attendance')} />
            <Action icon={UserPlus} label="Add member" onPress={() => router.push('/members/add')} />
            <Action icon={Megaphone} label="Notice" onPress={() => router.push('/broadcast')} />
            <Action icon={Share2} label="Share code" onPress={invite} />
          </Card>
          <Card style={{ gap: 12 }}>
            <Text v="heading">This week</Text>
            <BarChart
              summary={`${plural(d.attendance.last7Days.reduce((a, x) => a + x.count, 0), 'check-in')} in the last 7 days`}
              data={d.attendance.last7Days.map((x) => ({ key: x.date, label: weekday(x.date), value: x.count, shown: String(x.count), detail: `${weekday(x.date)} ${formatDay(x.date)}: ${plural(x.count, 'check-in')}` }))}
            />
          </Card>
          <Pressable accessibilityRole="button" accessibilityLabel={`${plural(d.quietMembers.count, 'member')} quiet for ${d.quietMembers.days} days or more`} onPress={() => router.push('/gym/quiet')} style={({ pressed }) => [s.quiet, pressed && { opacity: 0.85 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text v="label" c={color.onInkSoft}>At risk</Text>
              <Text v="title" c={color.white}><Text v="title" num c={color.lemon} accessibilityRole={undefined}>{d.quietMembers.count}</Text> quiet {d.quietMembers.count === 1 ? 'member' : 'members'}</Text>
              <Text v="small" c={color.onInkSoft}>No check-in for {d.quietMembers.days} days or more. A call often brings them back.</Text>
            </View>
            <ChevronRight size={22} color={color.white} />
          </Pressable>
          <Section title="Fees" action={{ label: 'All fees', onPress: () => router.navigate('/owner/fees') }}>
            <Stat tone="mint" value={rupees(d.fees.collectedThisMonth)} label={`Collected in ${monthTitle(d.month).split(' ')[0]}`} />
            <Split>
              <Stat tone={d.fees.overdue.count ? 'danger' : 'white'} value={rupees(d.fees.overdue.outstanding)} label={`${d.fees.overdue.count} overdue`} onPress={() => router.navigate({ pathname: '/owner/fees', params: { status: 'OVERDUE' } })} />
              <Stat value={rupees(d.fees.dueNext7Days.amount)} label={`${d.fees.dueNext7Days.count} due in 7 days`} />
            </Split>
          </Section>
          <Section title="Members" action={{ label: 'Trends', onPress: () => router.push('/gym/trends') }}>
            <Split>
              <Stat value={String(d.members.active)} label="Active" />
              <Stat value={String(d.members.invited)} label="Invited" />
              <Stat value={`+${d.members.joinedThisMonth}`} label="Joined this month" />
              <Stat value={String(d.members.leftThisMonth)} label="Left this month" />
            </Split>
            <Row left={<RowIcon icon={TrendingUp} />} title={plural(d.team.activePlans, 'active plan')} sub={`${plural(d.team.activeTrainers, 'trainer')} in your team`} onPress={() => router.push('/trainers')} />
          </Section>
        </>}
      </Loaded>
      <PushCard />
    </Screen>
  )
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 12 },
  action: { flex: 1, alignItems: 'center', gap: 6, minHeight: 72 },
  actionIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.ink, borderRadius: 28, padding: 22 },
})
