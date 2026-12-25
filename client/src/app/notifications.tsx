import { router } from 'expo-router'
import { Bell, Settings } from 'lucide-react-native'

import { useNotifications } from '@/api/notices'
import { ListScreen } from '@/components/Screen'
import { IconButton } from '@/components/ui'
import { NotificationCard } from '@/features/inbox/NotificationCard'

export default function Notifications() {
  const list = useNotifications()
  return (
    <ListScreen
      back title="Notifications" right={<IconButton icon={Settings} label="Choose what you get" onPress={() => router.push('/notification-settings')} />} list={list} keyOf={(n) => n.id}
      empty={{ icon: Bell, title: 'You are all caught up', text: 'Notices, new plans and reminders show up here.' }}
      row={(n) => <NotificationCard n={n} />}
    />
  )
}
