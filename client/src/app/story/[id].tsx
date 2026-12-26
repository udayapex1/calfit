import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Animated, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { markStorySeen, ringsKey, useDeleteStory, useReplyStory, useStories, useViewers } from '@/api/stories'
import type { Story } from '@/api/types'
import { Ib, T, useAV } from '@/components/kit'
import { goBack } from '@/components/Screen'
import { Confirm, Sheet } from '@/components/Sheet'
import { Avatar } from '@/components/ui'
import { Full } from '@/features/camera/Full'
import { nameOf } from '@/features/inbox/parts'
import { ago } from '@/lib/dates'
import { firstName } from '@/lib/format'
import { toast } from '@/state/toast'
import { color, font } from '@/theme'

const PHOTO_MS = 6_000
const VIDEO_MS = 15_000

/** One person's stories, one after the other. Tap the right side for the next, the left for the one before. */
export default function StoryViewer() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const inset = useSafeAreaInsets()
  const client = useQueryClient()
  const query = useStories(id)
  const items = query.data?.items ?? []
  const [i, setI] = useState(-1)
  const [paused, setPaused] = useState(false)
  const [viewersOf, setViewersOf] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Story | null>(null)
  const bar = useAV()
  const closed = useRef(false)

  // Start at the first one not seen yet.
  useEffect(() => {
    if (i >= 0 || !query.data) return
    const first = items.findIndex((x) => !x.seen)
    setI(first < 0 ? 0 : first)
  }, [query.data, items, i])

  const close = useCallback(() => {
    if (closed.current) return
    closed.current = true
    void client.invalidateQueries({ queryKey: ringsKey })
    goBack()
  }, [client])
  const next = useCallback(() => (i < items.length - 1 ? setI(i + 1) : close()), [i, items.length, close])
  const x = i >= 0 ? items[i] : undefined

  // Seen as soon as it shows.
  useEffect(() => { if (x && !x.isMine && !x.seen) markStorySeen(x.storyId).catch(() => undefined) }, [x])

  // The bar fills while it shows; a video moves on when it ends.
  const held = paused || !!viewersOf || !!deleting
  useEffect(() => {
    if (!x) return
    bar.setValue(0)
  }, [x, bar])
  useEffect(() => {
    if (!x || held) { bar.stopAnimation(); return }
    let from = 0
    bar.stopAnimation((v) => { from = v })
    const anim = Animated.timing(bar, { toValue: 1, duration: (x.kind === 'VIDEO' ? VIDEO_MS : PHOTO_MS) * (1 - from), easing: Easing.linear, useNativeDriver: false })
    anim.start(({ finished }) => { if (finished && x.kind === 'PHOTO') next() })
    return () => anim.stop()
  }, [x, held, bar, next])

  useEffect(() => {
    if (query.data && items.length === 0) close()
  }, [query.data, items.length, close])
  if (query.error) return <View style={[s.fill, s.center]}><T c={color.onInk} center>These stories are not open to you.</T><Ib n="x" t="Close" c={color.onInk} on={goBack} /></View>
  if (!x) return <View style={[s.fill, s.center]}><ActivityIndicator color={color.onInk} /></View>

  const who = query.data!.person
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'web'} style={s.fill}>
      <View style={[s.fill, { paddingTop: inset.top }]}>
        <Full uri={x.url} video={x.kind === 'VIDEO'} loop={false} paused={held} onEnd={next} label={`Story from ${nameOf(who)}`} />
        <View style={s.bars}>
          {items.map((it, n) => (
            <View key={it.storyId} style={s.track}>
              <Animated.View style={[s.fillBar, { width: n < i ? '100%' : n > i ? '0%' : bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
            </View>
          ))}
        </View>
        <View style={s.head}>
          <Avatar name={who.name} url={who.avatarUrl} size={38} />
          <Pressable style={{ flex: 1 }} onPress={() => { if (!x.isMine) router.push({ pathname: '/people/[id]', params: { id: who.userId } }) }} accessibilityRole="button" accessibilityLabel={`${nameOf(who)}, ${ago(x.createdAt)}`}>
            <T w={7} c={color.onInk}>{x.isMine ? 'Your story' : firstName(who.name)} <T s={14} c={color.onInkMute}>{ago(x.createdAt)}</T></T>
          </Pressable>
          {x.isMine && <Ib n="trash" t="Delete this story" c={color.onInk} on={() => setDeleting(x)} />}
          <Ib n="x" t="Close" c={color.onInk} on={close} />
        </View>
        <Pressable accessibilityLabel="Previous" onPress={() => setI(Math.max(0, i - 1))} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} style={[s.tap, { left: 0, width: '32%' }]} />
        <Pressable accessibilityLabel="Next" onPress={next} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} style={[s.tap, { right: 0, width: '68%' }]} />
        {!!x.caption && <View pointerEvents="none" style={s.caption}><T s={22} w={7} c={color.onInk}>{x.caption}</T></View>}
      </View>
      <View style={{ paddingBottom: Math.max(inset.bottom, 12) }}>
        {x.isMine
          ? <Pressable onPress={() => setViewersOf(x.storyId)} style={s.viewers} accessibilityRole="button" accessibilityLabel={`Seen by ${x.viewCount ?? 0}`}>
              <Ib n="eye" t="Who watched" c={color.onInk} on={() => setViewersOf(x.storyId)} />
              <T w={7} c={color.onInk}>Seen by {x.viewCount ?? 0}</T>
            </Pressable>
          : <Reply storyId={x.storyId} name={firstName(who.name)} onTyping={setPaused} />}
      </View>
      <Viewers storyId={viewersOf} onClose={() => setViewersOf(null)} />
      <DeleteStory story={deleting} userId={id} onClose={() => setDeleting(null)} onDone={() => { setDeleting(null); if (items.length <= 1) close(); else setI(Math.max(0, i - 1)) }} />
    </KeyboardAvoidingView>
  )
}

function Reply({ storyId, name, onTyping }: { storyId: string; name: string; onTyping: (on: boolean) => void }) {
  const [text, setText] = useState('')
  const reply = useReplyStory(() => { setText(''); Keyboard.dismiss(); toast(`Sent to ${name}`) })
  const send = () => { const t = text.trim(); if (t && !reply.isPending) reply.mutate({ storyId, text: t }) }
  return (
    <View style={s.reply}>
      <TextInput value={text} onChangeText={setText} onFocus={() => onTyping(true)} onBlur={() => onTyping(false)} placeholder={`Reply to ${name}`} placeholderTextColor="#ffffffb0"
        accessibilityLabel={`Reply to ${name}`} maxLength={500} returnKeyType="send" onSubmitEditing={send} submitBehavior="submit" style={s.field} />
      <Ib n="send" t="Send" c={color.onInk} on={send} />
    </View>
  )
}

function Viewers({ storyId, onClose }: { storyId: string | null; onClose: () => void }) {
  const viewers = useViewers(storyId)
  const items = viewers.data?.items ?? []
  return (
    <Sheet open={!!storyId} onClose={onClose} title="Seen by">
      {viewers.isPending ? <ActivityIndicator color={color.ink} /> : items.length === 0 ? <T c={color.mute}>Nobody yet.</T> : items.map((v) => (
        <View key={v.person.userId} style={s.viewer}>
          <Avatar name={v.person.name} url={v.person.avatarUrl} size={40} />
          <T w={7} style={{ flex: 1 }}>{nameOf(v.person)}</T>
          <T s={13} c={color.mute}>{ago(v.viewedAt)}</T>
        </View>
      ))}
    </Sheet>
  )
}

function DeleteStory({ story, userId, onClose, onDone }: { story: Story | null; userId: string; onClose: () => void; onDone: () => void }) {
  const remove = useDeleteStory(userId, () => { toast('Story deleted'); onDone() })
  return (
    <Confirm open={!!story} onClose={onClose} title="Delete this story?" text="It goes away for everyone now." action="Delete" danger busy={remove.isPending} onConfirm={() => story && remove.mutate(story.storyId)} />
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.ink },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  bars: { flexDirection: 'row', gap: 5, paddingHorizontal: 16, paddingTop: 8 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: '#ffffff40', overflow: 'hidden' },
  fillBar: { height: 3, backgroundColor: color.onInk },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 6, paddingTop: 10, zIndex: 2 },
  tap: { position: 'absolute', top: 90, bottom: 0 },
  caption: { position: 'absolute', left: 20, right: 20, bottom: 24 },
  viewers: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, minHeight: 52 },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingTop: 8 },
  field: { flex: 1, fontFamily: font.medium, fontSize: 16, color: color.onInk, borderWidth: 1, borderColor: '#ffffff55', borderRadius: 99, paddingHorizontal: 18, paddingVertical: 11 },
  viewer: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
})
