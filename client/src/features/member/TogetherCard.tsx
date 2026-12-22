import { router } from 'expo-router'
import { Flame } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'

import { useBuddies } from '@/api/together'
import { Text } from '@/components/Text'
import { Avatar, Card, Row, RowIcon } from '@/components/ui'
import { firstName } from '@/lib/format'
import { buddyLine } from '@/lib/together'
import { color } from '@/theme'

/** Home: streaks together, the one that needs you first. Hidden until there is one or an invite. */
export function TogetherCard() {
  const { data } = useBuddies()
  if (!data) return null
  const i = data.incoming[0]
  if (i) {
    return <Row tone="lemon" left={<RowIcon icon={Flame} tone="white" />} title={`${firstName(i.person.name)} wants a streak with you`} sub="Tap to answer" onPress={() => router.push('/buddies')} />
  }
  const sorted = [...data.items].sort((a, b) => Number(b.endsToday && !b.meToday) - Number(a.endsToday && !a.meToday) || Number(b.partnerToday && !b.meToday) - Number(a.partnerToday && !a.meToday))
  const top = sorted[0]
  if (!top) return null
  const hot = top.endsToday && !top.meToday
  return (
    <Card tone={hot ? 'sun' : 'white'} onPress={() => router.push('/buddies')} label="Streaks together" style={{ gap: 10 }}>
      <View style={st.row}>
        <Text v="label" style={{ flex: 1 }}>Streaks together</Text>
        {data.items.length > 1 && <Text v="small" c={color.mute}>{data.items.length} friends</Text>}
      </View>
      <View style={st.row}>
        <Avatar name={top.partner.name} url={top.partner.avatarUrl} size={40} />
        <View style={{ flex: 1 }}>
          <Text v="strong" numberOfLines={1}>{top.partner.name}</Text>
          <Text v="small" c={hot ? color.inkSoft : color.mute} numberOfLines={1}>{buddyLine(top, firstName(top.partner.name))}</Text>
        </View>
        <Text v="heading" num>{top.current}</Text>
        <Flame size={20} color={top.current > 0 ? '#F07A2A' : color.mute} fill={top.current > 0 ? '#FFBD59' : 'none'} />
      </View>
    </Card>
  )
}

const st = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10 } })
