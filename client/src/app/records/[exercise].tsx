import { router, useLocalSearchParams } from 'expo-router'
import { Dumbbell, Share2, ShieldCheck, Trophy } from 'lucide-react-native'

import { useAskVerification, useRecord } from '@/api/workouts'
import { BarChart } from '@/components/BarChart'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Row, RowIcon, Section } from '@/components/ui'
import { LiftTag } from '@/features/training/LiftTag'
import { formatDay } from '@/lib/dates'
import { setText } from '@/lib/workout'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function RecordScreen() {
  const { exercise } = useLocalSearchParams<{ exercise: string }>()
  const gymId = useGymId()
  const query = useRecord(exercise)
  const ask = useAskVerification(gymId, () => toast('Your gym was asked to verify this lift'))
  const top = query.data?.history[0]
  return (
    <Screen
      back title={query.data?.name ?? 'Record'} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}
      right={top && <IconButton icon={Share2} label="Share this record" onPress={() => router.push({ pathname: '/share', params: { exercise } })} />}
    >
      <Loaded query={query}>
        {({ history }) => {
          const best = history[0]
          if (!best) return <Empty icon={Dumbbell} title="No record yet" text="Log this exercise with weight and your best set shows up here." action={{ label: 'Log workout', onPress: () => router.push('/workouts/log') }} />
          return <>
            <Card tone="lemon" style={{ borderRadius: 32, padding: 24, gap: 8 }}>
              <Text v="label">Your record · {formatDay(best.performedOn)}</Text>
              <Text v="display" num>{setText(best)}</Text>
              <LiftTag status={best.status} />
            </Card>
            {best.canRequestVerification && (
              <Card style={{ gap: 12 }}>
                <Text c={color.mute}>Did a trainer or the owner see this lift? They can verify it, and it gets a mark on the leaderboard.</Text>
                <Button small label="Ask your gym to verify" icon={ShieldCheck} busy={ask.isPending} onPress={() => ask.mutate(best.liftId)} />
              </Card>
            )}
            {best.status === 'REJECTED' && <Text v="small" c={color.mute}>Your gym could not confirm this lift, so it does not count on the leaderboard. Log it again when someone from the gym is there to see it.</Text>}
            {history.length > 1 && (
              <Card style={{ gap: 12 }}>
                <Text v="heading">Progress</Text>
                <BarChart summary={`From ${setText(history.at(-1) ?? best)} to ${setText(best)}`} data={history.slice(0, 7).reverse().map((l) => ({ key: l.liftId, label: formatDay(l.performedOn).slice(0, 6), value: l.weightKg, shown: String(l.weightKg), detail: `${formatDay(l.performedOn)}: ${setText(l)}` }))} />
              </Card>
            )}
            <Section title="Every record">
              {history.map((l) => <Row key={l.liftId} title={setText(l)} sub={formatDay(l.performedOn)} right={<LiftTag status={l.status} />} />)}
            </Section>
            {!!gymId && <Row left={<RowIcon icon={Trophy} />} title="See the leaderboard" onPress={() => router.push({ pathname: '/leaderboard', params: { exercise } })} />}
          </>
        }}
      </Loaded>
    </Screen>
  )
}
