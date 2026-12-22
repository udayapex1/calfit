import { router } from 'expo-router'
import { Check, Swords, Trophy } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'

import { useAnswerChallenge, useCancelChallenge, useChallenges } from '@/api/together'
import type { Challenge } from '@/api/types'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, Section, Tag } from '@/components/ui'
import { formatDay } from '@/lib/dates'
import { firstName, plural } from '@/lib/format'
import { challengeLine } from '@/lib/together'
import { color } from '@/theme'

export default function Challenges() {
  const query = useChallenges()
  return (
    <Screen back title="Challenges" sub="One friend, one goal, 3 to 14 days." refreshing={query.isRefetching} onRefresh={query.refetch}>
      <Loaded query={query} rows={3} height={120}>
        {({ items }) => {
          const open = items.filter((c) => c.status === 'PENDING' || c.status === 'ACTIVE')
          const done = items.filter((c) => c.status === 'DONE')
          if (!items.length) return <Empty icon={Swords} tone="sky" title="No challenges yet" text="Open a friend's profile and tap Challenge: most check-ins, or the best lift." />
          return <>
            {open.length > 0 && <Section title="Now">{open.map((c) => <ChallengeCard key={c.challengeId} c={c} />)}</Section>}
            {done.length > 0 && <Section title="Ended">{done.map((c) => <ChallengeCard key={c.challengeId} c={c} />)}</Section>}
          </>
        }}
      </Loaded>
    </Screen>
  )
}

function ChallengeCard({ c }: { c: Challenge }) {
  const answer = useAnswerChallenge()
  const cancel = useCancelChallenge()
  const name = firstName(c.opponent.name)
  const asked = c.status === 'PENDING' && !c.mine
  const won = c.result === 'WON'
  const tone = asked ? 'lemon' : c.status === 'ACTIVE' ? 'sky' : won ? 'mint' : 'white'
  return (
    <Card tone={tone} style={{ gap: 12 }} onPress={() => router.push({ pathname: '/people/[id]', params: { id: c.opponent.userId } })} label={`${c.title} with ${c.opponent.name}`}>
      <View style={st.row}>
        <Avatar name={c.opponent.name} url={c.opponent.avatarUrl} size={44} />
        <View style={{ flex: 1 }}>
          <Text v="strong">{c.title}</Text>
          <Text v="small" c={color.inkSoft}>{`With ${name} · ${plural(c.days, 'day')}`}</Text>
        </View>
        {c.status === 'DONE' ? <Tag tone={won ? 'ink' : 'white'} icon={won ? Trophy : undefined} label={challengeLine(c, name)} /> : <Tag tone="white" label={challengeLine(c, name)} />}
      </View>
      {(c.status === 'ACTIVE' || c.status === 'DONE') && c.me && c.them && (
        <View style={st.row}>
          <Score label="You" text={c.me.text} ahead={c.me.value > c.them.value} />
          <Score label={name} text={c.them.text} ahead={c.them.value > c.me.value} />
        </View>
      )}
      {c.status === 'ACTIVE' && c.endDate && <Text v="small" c={color.inkSoft}>Ends {formatDay(c.endDate)}{c.kind === 'LIFT' ? '. Log your sets in a workout.' : '. Every check-in day counts.'}</Text>}
      {asked && (
        <View style={st.row}>
          <Button small label="Accept" icon={Check} busy={answer.isPending && answer.variables.accept} disabled={answer.isPending} onPress={() => answer.mutate({ challengeId: c.challengeId, accept: true })} />
          <Button small variant="light" label="Decline" disabled={answer.isPending} onPress={() => answer.mutate({ challengeId: c.challengeId, accept: false })} />
          {c.answerBy && <Text v="tiny" c={color.inkSoft} style={{ flex: 1, textAlign: 'right' }}>Answer by {formatDay(c.answerBy)}</Text>}
        </View>
      )}
      {c.status === 'PENDING' && c.mine && <Button small variant="light" label="Cancel challenge" busy={cancel.isPending} onPress={() => cancel.mutate(c.challengeId)} />}
    </Card>
  )
}

const Score = ({ label, text, ahead }: { label: string; text: string; ahead: boolean }) => (
  <View style={[st.score, ahead && { backgroundColor: color.white }]}>
    <Text v="tiny" c={color.inkSoft} numberOfLines={1}>{label}{ahead ? ' · ahead' : ''}</Text>
    <Text v="heading" num>{text}</Text>
  </View>
)

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  score: { flex: 1, borderRadius: 18, padding: 12, backgroundColor: 'rgba(255,255,255,0.5)', gap: 2 },
})
