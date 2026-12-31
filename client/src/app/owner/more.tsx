import { router, type Href } from 'expo-router'
import { Building2, CalendarOff, ClipboardList, Copy, Dumbbell, FileUp, Megaphone, Newspaper, QrCode, Share2, ShieldCheck, Tags, TrendingUp, Trophy, User, UserRoundCheck, UserRoundPlus, Users, UsersRound, type LucideIcon } from 'lucide-react-native'
import * as Clipboard from 'expo-clipboard'
import { Share, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useGym, useJoinGym } from '@/api/gyms'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, Row, RowIcon, Section } from '@/components/ui'
import { AccessBanner } from '@/features/gym/Access'
import { dayOf, formatDay } from '@/lib/dates'
import { plural, rupees } from '@/lib/format'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const Item = ({ icon, title, sub, href }: { icon: LucideIcon; title: string; sub?: string; href: Href }) => <Row left={<RowIcon icon={icon} />} title={title} sub={sub} onPress={() => router.push(href)} />
const STATUS = { TRIAL: 'Free trial', ACTIVE: 'Active', GRACE: 'Payment due', READ_ONLY: 'Read-only' } as const

export default function More() {
  const gymId = useGymId()
  const { data: me } = useMe()
  const { data: gym, refetch, isRefetching } = useGym(gymId)
  const member = me?.gyms.some((g) => g.gymId === gymId && g.role === 'MEMBER' && g.status === 'ACTIVE')
  const join = useJoinGym({ onDone: () => toast('You are a member now. Switch to it under Gyms and roles to check in.') })
  const sub = gym?.subscription
  const until = sub && (sub.status === 'TRIAL' ? sub.trialEndsAt : sub.status === 'GRACE' ? sub.graceEndsAt : sub.status === 'ACTIVE' ? sub.currentPeriodEnd : null)
  return (
    <Screen title={gym?.name ?? 'Your gym'} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <AccessBanner />
      {gym?.code && (
        <Card tone="lemon" style={{ gap: 10, borderRadius: 32 }}>
          <Text v="label">Join code</Text>
          <Text v="display" selectable style={{ letterSpacing: 5 }} accessibilityLabel={gym.code.split('').join(' ')}>{gym.code}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Share" icon={Share2} onPress={() => void Share.share({ message: `Join ${gym.name} on CALFIT. Open the app, choose "Join a gym" and enter the code ${gym.code}.` })} />
            <Button small variant="light" label="Copy" icon={Copy} onPress={() => void Clipboard.setStringAsync(gym.code as string).then(() => toast('Code copied'))} />
          </View>
        </Card>
      )}
      <Section title="Front desk">
        <Item icon={QrCode} title="Check-in code" sub="Show it on a phone or tablet at the entrance" href="/gym/qr" />
        <Item icon={UserRoundCheck} title="Join requests" sub={gym?.pendingJoinRequests ? `${gym.pendingJoinRequests} waiting` : 'None waiting'} href="/gym/requests" />
        <Item icon={CalendarOff} title="Holidays" href="/gym/holidays" />
        <Item icon={Megaphone} title="Notices" href="/notices" />
        <Item icon={Newspaper} title="Posts" sub="Post as your gym in every member's feed" href="/gym/posts" />
      </Section>
      <Section title="Coaching">
        <Item icon={Dumbbell} title="Trainers" href="/trainers" />
        <Item icon={UsersRound} title="Trainer groups" sub="Give many members to a trainer at once" href="/trainers/groups" />
        <Item icon={ClipboardList} title="Workout and diet templates" href="/templates" />
        <Item icon={Trophy} title="Leaderboard" sub="Best lifts in your gym" href="/leaderboard" />
        <Item icon={ShieldCheck} title="Lifts to verify" href="/gym/lifts" />
      </Section>
      <Section title="Business">
        <Item icon={Tags} title="Fee plans" href="/fees/plans" />
        <Item icon={TrendingUp} title="Trends" href="/gym/trends" />
        <Item icon={Users} title="Quiet members" href="/gym/quiet" />
        <Item icon={FileUp} title="Import members" href="/members/import" />
      </Section>
      <Section title="Settings">
        <Item icon={Building2} title="Gym details" sub="Photos, address, check-in area and opening hours" href="/gym/edit" />
        {gym?.code && !member && <Row left={<RowIcon icon={UserRoundPlus} />} title="Train here yourself" sub="Join as a member to check in and build a streak" disabled={join.isPending} onPress={() => join.mutate({ code: gym.code as string, whatsappConsent: false })} />}
        <Item icon={User} title="You" sub="Profile, gyms and sign out" href="/account" />
      </Section>
      {sub && (
        <Card style={{ gap: 4 }}>
          <Text v="label">Your subscription</Text>
          <Text v="heading">{STATUS[sub.status]}{sub.trialDaysLeft !== null ? `, ${plural(sub.trialDaysLeft, 'day')} left` : ''}</Text>
          <Text v="small" c={color.mute}>{[`${rupees(sub.pricePerMonth)} a month`, until && `until ${formatDay(dayOf(until))}`].filter(Boolean).join(' · ')}</Text>
        </Card>
      )}
    </Screen>
  )
}
