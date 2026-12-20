import { router } from 'expo-router'
import { HeartHandshake, ImagePlus, Trophy } from 'lucide-react-native'
import { useState } from 'react'

import { useMe } from '@/api/auth'
import { useFeed, type FeedScope } from '@/api/social'
import type { FeedPost } from '@/api/types'
import { Chips } from '@/components/Form'
import { Avatar, Row, RowIcon } from '@/components/ui'

import { PostCard } from './PostCard'

/** The feed as the rows of a ListScreen: Home puts its own cards on top, Activity shows it alone. */
export function useFeedScreen(explore: '/member/explore' | '/explore') {
  const [scope, setScope] = useState<FeedScope>('following')
  const list = useFeed(scope)
  const { data: me } = useMe()
  return {
    chips: <>
      {me?.ageGroup === 'ADULT' && <Row left={<Avatar name={me.name} url={me.avatarUrl} />} title="Share something" sub="A photo or a few words" right={<RowIcon icon={ImagePlus} tone="lemon" />} chevron={false} onPress={() => router.push('/posts/new')} />}
      <Chips label="Whose activity" value={scope} onChange={setScope} options={[{ value: 'following', label: 'Friends' }, { value: 'gym', label: 'My gym' }]} />
    </>,
    props: {
      list, gap: 12, keyOf: (p: FeedPost) => p.postId, row: (p: FeedPost) => <PostCard post={p} />,
      empty: scope === 'following'
        ? { icon: HeartHandshake, title: 'Train together', text: 'Follow people from your gym to see their posts, records and badges here.', action: { label: 'Find people', onPress: () => router.navigate(explore) } }
        : { icon: Trophy, title: 'Nothing here yet', text: 'Posts and new records of people with a public profile at your gym show up here.' },
    },
  }
}
