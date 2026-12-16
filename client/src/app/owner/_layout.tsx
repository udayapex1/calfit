import { Redirect } from 'expo-router'
import { CalendarCheck, House, LayoutGrid, Users, Wallet } from 'lucide-react-native'

import { RoleTabs, type TabItem } from '@/components/TabBar'
import { useCurrent } from '@/state/current'

const ITEMS: TabItem[] = [
  { name: 'index', label: 'Today', icon: House },
  { name: 'members', label: 'Members', icon: Users },
  { name: 'fees', label: 'Fees', icon: Wallet },
  { name: 'attendance', label: 'Check-ins', icon: CalendarCheck },
  { name: 'more', label: 'More', icon: LayoutGrid },
]

export default function Layout() {
  if (useCurrent()?.role !== 'OWNER') return <Redirect href="/" />
  return <RoleTabs items={ITEMS} />
}
