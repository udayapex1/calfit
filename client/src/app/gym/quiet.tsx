import { router } from 'expo-router'
import { MessageCircle, Phone, PartyPopper } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useGym, useQuietMembers } from '@/api/gyms'
import { Chips } from '@/components/Form'
import { ListScreen } from '@/components/Screen'
import { Avatar, IconButton, Row } from '@/components/ui'
import { call, whatsapp } from '@/lib/contact'
import { formatDay } from '@/lib/dates'
import { firstName, plural } from '@/lib/format'
import { useGymId } from '@/state/current'

export default function Quiet() {
  const gymId = useGymId()
  const { data: gym } = useGym(gymId)
  const [days, setDays] = useState(7)
  const list = useQuietMembers(gymId, days)
  return (
    <ListScreen
      back title="Quiet members" sub="Longest away first" list={list} keyOf={(m) => m.memberId}
      top={<Chips label="No check-in for" value={days} onChange={setDays} options={[7, 14, 30].map((value) => ({ value, label: `${value}+ days` }))} />}
      empty={{ icon: PartyPopper, tone: 'mint', title: 'Everyone is showing up', text: `No active member has been away for ${days} days.` }}
      row={(m) => (
        <Row
          left={<Avatar name={m.name} url={m.avatarUrl} />} title={m.name ?? 'Member'} chevron={false} onPress={() => router.push({ pathname: '/members/[id]', params: { id: m.memberId } })}
          sub={m.lastCheckInDate ? `${plural(m.daysSince ?? 0, 'day')} since ${formatDay(m.lastCheckInDate)}` : m.joinedOn ? `Joined ${formatDay(m.joinedOn)}, never checked in` : 'Never checked in'}
          actions={m.phone ? (
            <View style={{ flexDirection: 'row', gap: 6, marginRight: -8 }}>
              <IconButton icon={MessageCircle} size={42} tone="soft" label={`WhatsApp ${m.name}`} onPress={() => void whatsapp(m.phone as string, `Hi ${firstName(m.name)}, we miss you at ${gym?.name ?? 'the gym'}. Shall we see you this week?`)} />
              <IconButton icon={Phone} size={42} tone="soft" label={`Call ${m.name}`} onPress={() => void call(m.phone as string)} />
            </View>
          ) : undefined}
        />
      )}
    />
  )
}
