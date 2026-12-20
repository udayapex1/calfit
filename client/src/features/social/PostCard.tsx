import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Award, BadgeCheck, Ellipsis, Heart, MapPin, MessageCircle } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useDeletePost, useLike } from '@/api/social'
import type { FeedPost } from '@/api/types'
import { Confirm } from '@/components/Sheet'
import { Text } from '@/components/Text'
import { Avatar, Card, IconButton, RowIcon } from '@/components/ui'
import { ago } from '@/lib/dates'
import { plural } from '@/lib/format'
import { frameRatio, gain, postTitle } from '@/lib/social'
import { setText } from '@/lib/workout'
import { toast } from '@/state/toast'
import { color, radius } from '@/theme'

import { openPerson } from './PersonRow'
import { ReportSheet } from './ReportSheet'

/** `alone`: on its own screen, where the whole text shows and the comments follow below. */
export function PostCard({ post, alone, onDeleted }: { post: FeedPost; alone?: boolean; onDeleted?: () => void }) {
  const [menu, setMenu] = useState(false)
  const like = useLike()
  const remove = useDeletePost(() => { setMenu(false); toast('Post deleted'); onDeleted?.() })
  const { author, caption, photo, records, badge, likedByMe, likesCount, commentsCount } = post
  const open = alone ? undefined : () => router.push({ pathname: '/posts/[id]', params: { id: post.postId } })
  const name = post.isMine ? 'You' : author.name
  return (
    <Card style={{ gap: 12, padding: 16 }}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={[name, postTitle(post), ago(post.createdAt)].filter(Boolean).join(', ')} accessibilityHint="Opens the profile" onPress={() => openPerson(author.userId)} style={({ pressed }) => [s.head, { flex: 1 }, pressed && { opacity: 0.7 }]}>
          <Avatar name={author.name} url={author.avatarUrl} />
          <View style={{ flex: 1 }}>
            <Text><Text v="strong">{name}</Text> {postTitle(post)}</Text>
            <Text v="small" c={color.mute}>{ago(post.createdAt)}</Text>
          </View>
        </Pressable>
        <IconButton icon={Ellipsis} label={post.isMine ? 'Delete this post' : 'Report this post'} tone="soft" size={36} onPress={() => setMenu(true)} />
      </View>
      {!!caption && <Text numberOfLines={alone ? undefined : 8} onPress={open}>{caption}</Text>}
      {photo && (
        <Pressable accessibilityRole="image" accessibilityLabel={`Photo by ${name === 'You' ? 'you' : name}`} disabled={!open} onPress={open}>
          <Image source={photo.url} recyclingKey={photo.url} contentFit="cover" transition={200} style={[s.photo, { aspectRatio: alone ? photo.width / photo.height : frameRatio(photo) }]} />
        </Pressable>
      )}
      {records.map((r) => (
        <View key={r.exercise} style={[s.box, { backgroundColor: color.sun }]}>
          <View style={{ flex: 1 }}><Text v="strong">{r.name}</Text><Text v="small" c={color.inkSoft}>{gain(r)}</Text></View>
          {r.verified && <BadgeCheck size={22} color={color.ink} fill={color.mint} accessibilityLabel="Verified" />}
          <Text v="heading" num>{setText(r)}</Text>
        </View>
      ))}
      {badge && <View style={[s.box, { backgroundColor: color.lemon }]}><RowIcon icon={Award} tone="white" /><Text v="strong" style={{ flex: 1 }}>{badge.name}</Text><Text v="heading" num>{badge.threshold}</Text></View>}
      {post.kind === 'CHECK_IN' && <View style={[s.box, { backgroundColor: color.mint }]}><RowIcon icon={MapPin} tone="white" /><Text v="strong" style={{ flex: 1 }}>{post.gymName ?? 'At the gym'}</Text></View>}
      <View style={{ flexDirection: 'row', gap: 22 }}>
        <Pressable
          accessibilityRole="button" accessibilityState={{ selected: likedByMe }} accessibilityLabel={`Like. ${plural(likesCount, 'like')}`} hitSlop={6}
          disabled={like.isPending} onPress={() => like.mutate({ postId: post.postId, on: !likedByMe })} style={({ pressed }) => [s.like, pressed && { opacity: 0.6 }]}
        >
          <Heart size={22} strokeWidth={2.2} color={likedByMe ? color.danger : color.ink} fill={likedByMe ? color.danger : 'none'} />
          <Text v="label" num c={likesCount ? color.ink : color.mute}>{likesCount ? plural(likesCount, 'like') : 'Like'}</Text>
        </Pressable>
        {!alone && (
          <Pressable accessibilityRole="button" accessibilityLabel={commentsCount ? plural(commentsCount, 'comment') : 'Comment'} hitSlop={6} onPress={open} style={({ pressed }) => [s.like, pressed && { opacity: 0.6 }]}>
            <MessageCircle size={21} strokeWidth={2.2} color={color.ink} />
            <Text v="label" num c={commentsCount ? color.ink : color.mute}>{commentsCount ? plural(commentsCount, 'comment') : 'Comment'}</Text>
          </Pressable>
        )}
      </View>
      {post.isMine
        ? <Confirm open={menu} onClose={() => setMenu(false)} title="Delete this post?" text={post.kind === 'POST' ? 'The post, its photo and its comments are deleted for everyone.' : 'It leaves the feed for everyone. Your record, badge or check-in stays.'} action="Delete post" danger busy={remove.isPending} onConfirm={() => remove.mutate(post.postId)} />
        : <ReportSheet open={menu} onClose={() => setMenu(false)} about="posts" id={post.postId} />}
    </Card>
  )
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.field, paddingHorizontal: 14, paddingVertical: 8 },
  photo: { width: '100%', borderRadius: radius.field, backgroundColor: color.line },
  like: { alignSelf: 'flex-start', minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 7 },
})
