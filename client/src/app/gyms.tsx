import { useMe } from '@/api/auth'
import { Screen } from '@/components/Screen'
import { GymList } from '@/features/account/GymList'

export default function Gyms() {
  const me = useMe()
  return <Screen back title="Gyms and roles" refreshing={me.isRefetching} onRefresh={() => void me.refetch()}><GymList /></Screen>
}
