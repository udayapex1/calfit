import { Redirect } from 'expo-router'
import { ClipboardList, Megaphone, User, Users } from 'lucide-react-native'

import { RoleTabs, type TabItem } from '@/components/TabBar'
import { useCurrent } from '@/state/current'

const ITEMS: TabItem[] = [
  { name: 'index', label: 'Members', icon: Users },
  { name: 'templates', label: 'Plans', icon: ClipboardList },
  { name: 'notices', label: 'Notices', icon: Megaphone },
  { name: 'me', label: 'You', icon: User },
]

export default function Layout() {
  if (useCurrent()?.role !== 'TRAINER') return <Redirect href="/" />
  return <RoleTabs items={ITEMS} />
}
