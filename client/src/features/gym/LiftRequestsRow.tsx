import { router } from 'expo-router'
import { ShieldCheck } from 'lucide-react-native'

import { useLiftRequests } from '@/api/workouts'
import { Row, RowIcon } from '@/components/ui'
import { plural } from '@/lib/format'
import { useGymId } from '@/state/current'

/** For owners and trainers, only while someone waits. */
export function LiftRequestsRow() {
  const n = useLiftRequests(useGymId()).items.length
  if (!n) return null
  return <Row tone="mint" left={<RowIcon icon={ShieldCheck} tone="white" />} title={`${plural(n, 'lift')} to verify`} sub="Members ask you to confirm a record" onPress={() => router.push('/gym/lifts')} />
}
