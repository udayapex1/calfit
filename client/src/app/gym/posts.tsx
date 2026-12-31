import { router } from 'expo-router'
import { Newspaper, Send } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'

import { useGymPosts, useTakeDownGymPost } from '@/api/social'
import type { FeedPost } from '@/api/types'
import { ListScreen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Button } from '@/components/ui'
import { AccessBanner, WriteButton } from '@/features/gym/Access'
import { PostCard } from '@/features/social/PostCard'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color } from '@/theme'

/** The owner's posts as the gym. Members see them in their Home feed. */
export default function GymPosts() {
  const gymId = useGymId()
  const list = useGymPosts(gymId)
  const [takingDown, setTakingDown] = useState<FeedPost | null>(null)
  const takeDown = useTakeDownGymPost(gymId, () => { setTakingDown(null); toast('Post taken down') })
  const write = () => router.push({ pathname: '/posts/new', params: { as: 'gym' } })
  return <>
    <ListScreen
      back title="Posts" list={list} keyOf={(p) => p.postId} gap={16}
      top={<>
        <AccessBanner />
        <Text c={color.mute}>Post as your gym. Every member sees it in their Home feed and can hype and comment. Up to 5 a day.</Text>
      </>}
      footer={<WriteButton label="New post" icon={Send} onPress={write} />}
      empty={{ icon: Newspaper, title: 'No posts yet', text: 'Show off new equipment, a member\'s milestone or this month\'s offer.' }}
      row={(p) => (
        <View style={{ gap: 8 }}>
          {/* Your own posts have Delete in their menu. One an earlier owner wrote is taken down here. */}
          <PostCard post={p} onDeleted={() => void list.refetch()} />
          {!p.isMine && <Button small variant="light" label="Take down" onPress={() => setTakingDown(p)} />}
        </View>
      )}
    />
    <Confirm open={!!takingDown} onClose={() => setTakingDown(null)} title="Take this post down?" text="It goes from every member's feed, with its photo, hypes and comments." action="Take down" danger busy={takeDown.isPending} onConfirm={() => takingDown && takeDown.mutate(takingDown.postId)} />
  </>
}
