import { Redirect } from 'expo-router'
import { CalendarCheck, Dumbbell, House, Megaphone, User } from 'lucide-react-native'

import { RoleTabs, type TabItem } from '@/components/TabBar'
import { useCurrent } from '@/state/current'

const ITEMS: TabItem[] = [
  { name: 'index', label: 'Home', icon: House },
  { name: 'plans', label: 'Plans', icon: Dumbbell },
  { name: 'streak', label: 'Streak', icon: CalendarCheck },
  { name: 'notices', label: 'Notices', icon: Megaphone },
  { name: 'me', label: 'You', icon: User },
]

export default function Layout() {
  // The role can end while the app is open.
  if (useCurrent()?.role !== 'MEMBER') return <Redirect href="/" />
  return <RoleTabs items={ITEMS} />
}
