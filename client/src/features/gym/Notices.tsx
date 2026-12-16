import { router } from 'expo-router'
import { Megaphone, Pin, Plus, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useBroadcasts, useDeleteBroadcast, useUnpinBroadcast } from '@/api/notices'
import type { Broadcast } from '@/api/types'
import { ListScreen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button, Card, IconButton, Tag } from '@/components/ui'
import { ago, dayOf, addDays, formatDay } from '@/lib/dates'
import { plural } from '@/lib/format'
import { useAccess, useCurrent } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

import { AccessBanner, WriteButton } from './Access'

/** The noticeboard. Owners write, unpin and delete; everyone else reads. */
export function Notices({ back }: { back?: boolean }) {
  const current = useCurrent()
  const gymId = current?.gymId ?? ''
  const owner = current?.role === 'OWNER'
  const { canWrite } = useAccess()
  const pinned = useBroadcasts(gymId, true)
  const rest = useBroadcasts(gymId, false)
  const [removing, setRemoving] = useState<Broadcast | null>(null)
  const remove = useDeleteBroadcast(gymId, () => { setRemoving(null); toast('Notice deleted') })
  const unpin = useUnpinBroadcast(gymId, () => toast('Notice unpinned'))

  const item = (b: Broadcast) => (
    <Card tone={b.isPinned ? 'lemon' : 'white'} style={{ gap: 6 }}>
      {/* pinnedUntil is the midnight after the last day. */}
      {b.isPinned && <Tag icon={Pin} label={b.pinnedUntil ? `Pinned until ${formatDay(addDays(dayOf(b.pinnedUntil), -1))}` : 'Pinned'} />}
      <Text v="heading">{b.title}</Text>
      <Text selectable>{b.body}</Text>
      <Text v="small" c={b.isPinned ? color.inkSoft : color.mute}>{b.createdBy.name ?? 'Your gym'} · {ago(b.sentAt)}{owner ? ` · ${plural(b.recipientsCount, 'person', 'people')}` : ''}</Text>
      {owner && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          {b.isPinned && <Button small variant="light" label="Unpin" busy={unpin.isPending} disabled={!canWrite} onPress={() => unpin.mutate(b.broadcastId)} />}
          <IconButton icon={Trash2} label={`Delete ${b.title}`} tone="soft" size={42} disabled={!canWrite} onPress={() => setRemoving(b)} />
        </View>
      )}
    </Card>
  )
  return <>
    <ListScreen
      back={back} title="Notices" sub={current?.gymName} gap={12} keyOf={(b) => b.broadcastId} row={item}
      list={{ ...rest, refetch: async (o) => { void pinned.refetch(); return rest.refetch(o) } }}
      top={(owner || pinned.items.length > 0) && <>
        {owner && <AccessBanner />}
        {owner && <WriteButton label="Write a notice" icon={Plus} onPress={() => router.push('/broadcast')} />}
        {pinned.items.map((b) => <View key={b.broadcastId}>{item(b)}</View>)}
      </>}
      empty={pinned.items.length ? { icon: Megaphone, title: 'No other notices' } : { icon: Megaphone, title: 'No notices yet', text: owner ? 'Tell everyone about closures, new classes or offers.' : 'News from your gym shows up here.' }}
    />
    <Confirm open={!!removing} onClose={() => setRemoving(null)} title="Delete this notice?" text="It disappears from the noticeboard. People who already got the notification keep it." action="Delete" danger busy={remove.isPending} onConfirm={() => removing && remove.mutate(removing.broadcastId)} />
  </>
}
