import { Redirect } from 'expo-router'

import { MemberTabs } from '@/components/Dock'
import { useCurrent } from '@/state/current'

export default function Layout() {
  // The role can end while the app is open.
  if (useCurrent()?.role !== 'MEMBER') return <Redirect href="/" />
  return <MemberTabs />
}
