import { router, useLocalSearchParams } from 'expo-router'
import { ClipboardList, IndianRupee, MessageCircle, Phone, Plus, Send, UserRoundCheck } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useMarkPresent } from '@/api/check-ins'
import { useFees } from '@/api/fees'
import { useGym } from '@/api/gyms'
import { useMember, useRemoveMember } from '@/api/members'
import { goBack, Screen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, Detail, Row, RowIcon, Section, Tag } from '@/components/ui'
import { FeeTag } from '@/features/fees/common'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { MEMBER_STATUS, phoneOf } from '@/features/members/common'
import { call, whatsapp } from '@/lib/contact'
import { dayOf, formatDay, formatRange } from '@/lib/dates'
import { firstName, plural, rupees } from '@/lib/format'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function MemberScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>()
  const gymId = useGymId()
  const { data: gym } = useGym(gymId)
  const query = useMember(gymId, id)
  const fees = useFees(gymId, { memberId: id })
  const [removing, setRemoving] = useState(false)
  const present = useMarkPresent(gymId, (r) => toast(`Marked present. ${plural(r.streak.currentStreak, 'day')} streak.`))
  const remove = useRemoveMember(gymId, () => { setRemoving(false); toast('Member removed'); goBack() })
  return (
    <Screen back refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); void fees.refetch() }}>
      <AccessBanner />
      <Loaded query={query}>
        {(m) => {
          const active = m.status === 'ACTIVE'
          const billable = active || m.status === 'INVITED'
          return <>
            <Card tone="lav" style={{ gap: 14, borderRadius: 32 }}>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <Avatar name={m.name} url={m.avatarUrl} size={64} ring />
                <View style={{ flex: 1, gap: 4 }}><Text v="heading">{m.name ?? 'Member'}</Text><Text v="small" c={color.inkSoft}>{phoneOf(m)}</Text></View>
                <Tag {...MEMBER_STATUS[m.status]} />
              </View>
              {!!m.phone && <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button small variant="light" icon={Phone} label="Call" style={{ flex: 1 }} onPress={() => void call(m.phone as string)} />
                <Button small variant="light" icon={MessageCircle} label="WhatsApp" style={{ flex: 1 }} onPress={() => void whatsapp(m.phone as string, m.registered ? `Hi ${firstName(m.name)}, ` : `Hi ${firstName(m.name)}, ${gym?.name} uses CALFIT. Install the app and sign in with this number to check in and see your plans.`)} />
              </View>}
            </Card>
            {active && <WriteButton label="Mark present today" icon={UserRoundCheck} variant="lemon" busy={present.isPending} onPress={() => present.mutate(id)} />}
            <Section title="Fees">
              <Loaded query={{ data: fees.first, error: fees.error, refetch: fees.refetch as never }} rows={1}>
                {() => fees.items.length
                  ? <>{[...fees.items].reverse().map((f) => <Row key={f.feeId} left={<RowIcon icon={IndianRupee} />} title={`${f.plan?.name ?? 'Fee'}, ${rupees(f.amount)}`} sub={`${formatRange(f.periodStart, f.periodEnd)}${f.balance > 0 ? `\n${rupees(f.balance)} to pay` : ''}`} right={<FeeTag status={f.status} />} chevron={false} onPress={() => router.push({ pathname: '/fees/[id]', params: { id: f.feeId } })} />)}</>
                  : <Text c={color.mute}>No fees yet.</Text>}
              </Loaded>
              {billable && <WriteButton small label="Add a fee" icon={Plus} onPress={() => router.push({ pathname: '/fees/give', params: { memberId: id, name: m.name ?? '', after: fees.items.filter((f) => f.status !== 'WAIVED').at(-1)?.periodEnd ?? '' } })} />}
            </Section>
            <Section title="Workout and diet">
              {active && <Row left={<RowIcon icon={Send} tone="sun" />} title="Send a plan" onPress={() => router.push({ pathname: '/members/send-plan', params: { memberId: id, name: m.name ?? '' } })} />}
              <Row left={<RowIcon icon={ClipboardList} />} title="Plans sent" onPress={() => router.push({ pathname: '/members/plans', params: { memberId: id, name: m.name ?? '' } })} />
            </Section>
            <Card>
              <Detail label="Uses the app" value={m.registered ? `Yes${m.username ? `, @${m.username}` : ''}` : 'Not yet'} />
              <Detail label="Added" value={formatDay(dayOf(m.addedAt))} />
              {m.joinedAt && <Detail label="Joined" value={formatDay(dayOf(m.joinedAt))} />}
              {m.removedAt && <Detail label={m.status === 'REJECTED' ? 'Declined' : 'Removed'} value={formatDay(dayOf(m.removedAt))} />}
              <Detail label="WhatsApp reminders" value={m.whatsappConsent ? 'Agreed' : 'Not agreed'} />
            </Card>
            {billable && <WriteButton label="Remove from gym" variant="danger" onPress={() => setRemoving(true)} />}
            <Confirm open={removing} onClose={() => setRemoving(false)} title={`Remove ${m.name ?? 'this member'}?`} text="They lose access at once. Their fees, check-ins and streak are kept, and you can add them again at any time." action="Remove" danger busy={remove.isPending} onConfirm={() => remove.mutate(id)} />
          </>
        }}
      </Loaded>
    </Screen>
  )
}
