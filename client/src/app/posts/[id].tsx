import { useLocalSearchParams } from 'expo-router'
import { Ellipsis, Flag, MessageCircle, SendHorizontal, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useComment, useComments, useDeleteComment, usePost } from '@/api/social'
import type { PostComment } from '@/api/types'
import { goBack, ListScreen, Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { ErrorState, Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, IconButton } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { PostCard } from '@/features/social/PostCard'
import { ReportSheet } from '@/features/social/ReportSheet'
import { ago } from '@/lib/dates'
import { color, font, radius } from '@/theme'

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: me } = useMe()
  const post = usePost(id)
  const comments = useComments(id)
  const [about, setAbout] = useState<PostComment | null>(null)
  // Gone, or no longer visible: one message instead of one for the post and one for its comments.
  if (post.error && !post.data) return <Screen back title="Post"><ErrorState error={post.error} onRetry={post.refetch} /></Screen>
  return <>
    <ListScreen
      back title="Post" gap={16} list={{ ...comments, refetch: async (o) => { void post.refetch(); return comments.refetch(o) } }} keyOf={(c) => c.commentId}
      top={<><Loaded query={post} rows={1} height={240}>{(p) => <PostCard post={p} alone onDeleted={goBack} />}</Loaded><Text v="heading">Comments</Text></>}
      row={(c) => <Comment c={c} onMore={() => setAbout(c)} />}
      empty={{ icon: MessageCircle, title: 'No comments yet', text: me?.ageGroup === 'ADULT' ? 'Be the first to say something nice.' : undefined }}
      footer={me?.ageGroup === 'ADULT' && post.data ? <Composer postId={id} /> : undefined}
    />
    <Menu postId={id} c={about} onClose={() => setAbout(null)} />
  </>
}

function Comment({ c, onMore }: { c: PostComment; onMore: () => void }) {
  const name = c.isMine ? 'You' : c.author.name
  return (
    <View style={s.comment}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}. Opens the profile`} onPress={() => openPerson(c.author.userId)}><Avatar name={c.author.name} url={c.author.avatarUrl} size={38} /></Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <Text v="small" c={color.mute}><Text v="label">{name}</Text> · {ago(c.createdAt)}</Text>
        <Text>{c.body}</Text>
      </View>
      <IconButton icon={Ellipsis} tone="soft" size={32} label={`More about the comment by ${c.isMine ? 'you' : c.author.name}`} onPress={onMore} />
    </View>
  )
}

function Composer({ postId }: { postId: string }) {
  const [body, setBody] = useState('')
  const send = useComment(postId, () => setBody(''))
  return (
    <View style={s.composer}>
      <TextInput
        accessibilityLabel="Write a comment" placeholder="Write a comment" placeholderTextColor="#7A7A84" cursorColor={color.ink} selectionColor={color.lav} maxFontSizeMultiplier={1.6}
        value={body} onChangeText={setBody} editable={!send.isPending} multiline maxLength={300} style={s.input}
      />
      <IconButton icon={SendHorizontal} tone="ink" label="Send comment" disabled={!body.trim() || send.isPending} onPress={() => send.mutate(body.trim())} />
    </View>
  )
}

function Menu({ postId, c, onClose }: { postId: string; c: PostComment | null; onClose: () => void }) {
  const [reporting, setReporting] = useState(false)
  const done = () => { setReporting(false); onClose() }
  const remove = useDeleteComment(postId, done)
  return <>
    <Sheet open={!!c && !reporting} onClose={onClose} title={c?.isMine ? 'Your comment' : `Comment by ${c?.author.name ?? ''}`}>
      <View style={{ gap: 8 }}>
        {c && !c.isMine && <Button variant="light" icon={Flag} label="Report" disabled={remove.isPending} onPress={() => setReporting(true)} />}
        {c?.canDelete && <Button variant="danger" icon={Trash2} label="Delete comment" busy={remove.isPending} onPress={() => remove.mutate(c.commentId)} />}
      </View>
    </Sheet>
    {c && <ReportSheet open={reporting} onClose={done} about="comments" id={c.commentId} />}
  </>
}

const s = StyleSheet.create({
  comment: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 48, maxHeight: 130, borderRadius: radius.card, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: font.medium, fontSize: 16, lineHeight: 22, color: color.ink, textAlignVertical: 'center' },
})
