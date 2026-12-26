import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMe } from '@/api/auth'
import { chatKey, chatsKey, useChats } from '@/api/chat'
import { request } from '@/api/client'
import { errorText } from '@/api/errors'
import { addStory, ringsKey, storiesKey } from '@/api/stories'
import type { ChatSummary } from '@/api/types'
import { Btn, Ib, Ic, Press, T, type IconName } from '@/components/kit'
import { goBack } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { Avatar } from '@/components/ui'
import { draft, type CameraTarget } from '@/features/camera/draft'
import { Full } from '@/features/camera/Full'
import { chatName, Duo } from '@/features/inbox/parts'
import { uploadPhoto, uploadVideo } from '@/features/photos/photo'
import { toast, toastError } from '@/state/toast'
import { color, font } from '@/theme'

/** Check the photo or clip, then choose where it goes. A video goes to a story or a Homies chat, never to one person. */
export default function Send() {
  const { to = '', chatId } = useLocalSearchParams<{ to?: CameraTarget; chatId?: string }>()
  const inset = useSafeAreaInsets()
  const client = useQueryClient()
  const { data: me } = useMe()
  const chats = useChats(me?.ageGroup === 'ADULT')
  const [caption, setCaption] = useState('')
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const shot = draft.current

  if (!shot) return <View style={[s.fill, s.center]}><Btn t="Close" on={goBack} /></View>
  const kind = shot.video ? 'video' : 'photo'
  const text = caption.trim() || undefined

  const upload = (purpose: 'STORY' | 'STORY_VIDEO' | 'CHAT' | 'CHAT_VIDEO') =>
    shot.video ? uploadVideo(shot.uri, purpose, shot) : uploadPhoto(shot, purpose)

  const toStory = async () => {
    if (busy) return
    setBusy('story')
    try {
      const up = await upload(shot.video ? 'STORY_VIDEO' : 'STORY')
      await addStory({ ...(shot.video ? { video: up } : { photo: up }), ...(text ? { caption: text } : {}) })
      void client.invalidateQueries({ queryKey: ringsKey })
      if (me) void client.invalidateQueries({ queryKey: storiesKey(me.id) })
      draft.current = null
      toast('Added to your story')
      goBack()
    } catch (e) { toastError(errorText(e)) } finally { setBusy(null) }
  }

  const toChat = async (chat: { chatId: string; title: string }) => {
    if (busy) return
    setPicking(false)
    setBusy(chat.chatId)
    try {
      const up = await upload(shot.video ? 'CHAT_VIDEO' : 'CHAT')
      await request(`/users/me/chats/${encodeURIComponent(chat.chatId)}/messages`, { method: 'POST', body: { ...(shot.video ? { video: up } : { photo: up }), ...(text ? { text } : {}) } })
      void client.invalidateQueries({ queryKey: chatKey(chat.chatId) })
      void client.invalidateQueries({ queryKey: chatsKey })
      draft.current = null
      toast(`Sent to ${chat.title}`)
      if (to === 'chat') goBack()
      else router.replace({ pathname: '/chat/[id]', params: { id: chat.chatId } })
    } catch (e) { toastError(errorText(e)) } finally { setBusy(null) }
  }

  const shareOut = async () => {
    if (!(await Sharing.isAvailableAsync())) return toastError('Sharing works in the phone app.')
    try { await Sharing.shareAsync(shot.uri, { mimeType: shot.video ? 'video/mp4' : 'image/jpeg', dialogTitle: 'Share to Instagram, Snapchat and more' }) } catch { /* closed */ }
  }

  // Photos go to any chat; videos only to Homies chats.
  const targets = (chats.data?.items ?? []).filter((c) => c.kind === 'HOMIES' || !shot.video)
  const here = to === 'chat' && chatId ? chats.data?.items.find((c) => c.chatId === chatId) : undefined
  const Go = ({ n, t, on, id }: { n: IconName; t: string; on: () => void; id: string }) => (
    <Press onPress={on} disabled={!!busy} style={s.go} accessibilityLabel={t}>
      <View style={s.goIcon}>{busy === id ? <ActivityIndicator color={color.onInk} /> : <Ic n={n} c={color.onInk} />}</View>
      <T s={12} c={color.onInk} numberOfLines={1} maxFontSizeMultiplier={1.2}>{t}</T>
    </Press>
  )

  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'web'} style={s.fill}>
      <Full uri={shot.uri} video={shot.video} label="Your photo" />
      <View style={[s.top, { paddingTop: inset.top + 4 }]}>
        <Ib n="back" t={shot.video ? 'Record again' : 'Take again'} c={color.onInk} on={() => router.replace({ pathname: '/camera', params: { to, ...(chatId ? { chatId } : {}) } })} />
        <View style={{ flex: 1 }} />
        <Ib n="x" t="Throw away" c={color.onInk} on={() => { draft.current = null; goBack() }} />
      </View>
      <View style={{ flex: 1 }} />
      <View style={[s.panel, { paddingBottom: Math.max(16, inset.bottom) }]}>
        <TextInput value={caption} onChangeText={setCaption} placeholder="Add a caption" placeholderTextColor="#ffffffb0" accessibilityLabel="Caption" maxLength={120} style={s.caption} />
        {to === 'story'
          ? <Btn t={busy ? 'Adding…' : 'Add to your story'} disabled={!!busy} on={() => void toStory()} />
          : to === 'chat' && chatId
            ? <Btn t={busy ? 'Sending…' : `Send to ${here ? chatName(here, me?.id) : 'the chat'}`} disabled={!!busy} on={() => void toChat({ chatId, title: here ? chatName(here, me?.id) : 'the chat' })} />
            : <>
                <T s={19} w={7} c={color.onInk} style={{ paddingLeft: 6 }}>Send to</T>
                <View style={s.row}>
                  <Go id="story" n="plus" t="Your story" on={() => void toStory()} />
                  {targets.length > 0 && <Go id="chats" n="msg" t="Chats" on={() => setPicking(true)} />}
                  {Platform.OS !== 'web' && <Go id="share" n="share" t="Instagram, Snapchat…" on={() => void shareOut()} />}
                </View>
              </>}
        <T s={14} c={color.onInkMute} center>Gone from CALFIT in 24 hours</T>
      </View>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Send to">
        {shot.video && <T s={14} c={color.mute}>Videos go to Homies chats only.</T>}
        {targets.map((c) => <ChatTarget key={c.chatId} chat={c} me={me?.id} busy={busy === c.chatId} onPress={() => void toChat({ chatId: c.chatId, title: chatName(c, me?.id) })} />)}
        {targets.length === 0 && <T c={color.mute}>No chats for a {kind} yet.</T>}
      </Sheet>
    </KeyboardAvoidingView>
  )
}

function ChatTarget({ chat, me, busy, onPress }: { chat: ChatSummary; me?: string; busy: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={s.target} accessibilityLabel={`Send to ${chatName(chat, me)}`}>
      {chat.kind === 'HOMIES' ? <Duo people={chat.people} size={40} /> : <Avatar name={chat.person?.name ?? null} url={chat.person?.avatarUrl} size={40} />}
      <View style={{ flex: 1 }}>
        <T w={7}>{chatName(chat, me)}</T>
        <T s={13} c={color.mute}>{chat.kind === 'HOMIES' ? `Group, ${chat.size} people` : 'Opens once'}</T>
      </View>
      {busy && <ActivityIndicator color={color.ink} />}
    </Press>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.ink },
  center: { justifyContent: 'center', padding: 40 },
  top: { flexDirection: 'row', paddingHorizontal: 8 },
  panel: { padding: 16, gap: 12 },
  caption: { fontFamily: font.medium, fontSize: 16, color: color.onInk, backgroundColor: '#1b182699', borderRadius: 99, paddingHorizontal: 18, paddingVertical: 11 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  go: { flex: 1, alignItems: 'center', gap: 6 },
  goIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#ffffff24', alignItems: 'center', justifyContent: 'center' },
  target: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
})
