import { Redirect } from 'expo-router'
import { Compass, House, ScanLine, Trophy, User } from 'lucide-react-native'

import { RoleTabs, type TabItem } from '@/components/TabBar'
import { useCurrent } from '@/state/current'

const ITEMS: TabItem[] = [
  { name: 'index', label: 'Home', icon: House },
  { name: 'explore', label: 'Explore', icon: Compass },
  { name: 'check-in', label: 'Check in', icon: ScanLine, open: '/check-in' },
  { name: 'leaderboard', label: 'Ranks', icon: Trophy },
  { name: 'me', label: 'Profile', icon: User },
]

export default function Layout() {
  // The role can end while the app is open.
  if (useCurrent()?.role !== 'MEMBER') return <Redirect href="/" />
  return <RoleTabs items={ITEMS} />
}
