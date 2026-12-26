import { router } from 'expo-router'
import { Bell } from 'lucide-react-native'
import { useEffect, useRef } from 'react'

import { STAFF_TYPES, useMarkRead, useNotifications } from '@/api/notices'
import { Ib } from '@/components/kit'
import { ListScreen } from '@/components/Screen'
import { NotificationCard } from '@/features/inbox/NotificationCard'

/** Notices from your gym's owner and trainers only. Likes, follows and the rest live in the inbox. */
export default function BellScreen() {
  const list = useNotifications()
  const read = useMarkRead()
  const items = list.items.filter((n) => STAFF_TYPES.has(n.type))
  const seen = useRef(new Set<string>())
  // Opening the bell clears its dot; each card still shows what was new.
  useEffect(() => {
    for (const n of items) if (!n.readAt && !seen.current.has(n.id)) { seen.current.add(n.id); read.mutate(n.id) }
  }, [items, read])
  return (
    <ListScreen
      back title="Notices" right={<Ib n="fil" t="Choose who can notify you" on={() => router.push('/alerts')} />} list={{ ...list, items }} keyOf={(n) => n.id}
      empty={{ icon: Bell, title: 'Nothing new', text: 'Notices and plans from your gym show up here.' }}
      row={(n) => <NotificationCard n={n} />}
    />
  )
}
