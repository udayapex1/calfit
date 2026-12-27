import { useQueryClient } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { router, useIsFocused, useLocalSearchParams } from 'expo-router'
import { MessageCircle } from 'lucide-react-native'
import { Fragment, useEffect, useRef, useState, type ComponentRef } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useMe } from '@/api/auth'
import { chatInfoKey, chatsKey, chatsUnreadKey, markRead, merge, olderMessages, useChat, useChatMessages, useSend } from '@/api/chat'
import { useCircles } from '@/api/circle'
import { hasCode } from '@/api/errors'
import { useBuddies, useInviteBuddy } from '@/api/together'
import type { ChatMessage, ChatSummary } from '@/api/types'
import { Btn, Db, Ib, Press, T } from '@/components/kit'
import { goBack } from '@/components/Screen'
import { Empty, Loading } from '@/components/States'
import { Avatar } from '@/components/ui'
import { openChat } from '@/features/account/push'
import { chatName, Duo, timeLeft } from '@/features/inbox/parts'
import { pickPhoto, uploadPhoto, type PhotoSource } from '@/features/photos/photo'
import { firstName } from '@/lib/format'
import { fitWithin } from '@/lib/social'
import { toast, toastError } from '@/state/toast'
import { color, font } from '@/theme'

/** A chat with one person, or the Homies chat of a circle. New messages are asked for every few seconds. */
export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { top, bottom } = useSafeAreaInsets()
  const focused = useIsFocused()
  const client = useQueryClient()
  const { data: me } = useMe()
  const info = useChat(id)
  const page = useChatMessages(id, focused && !info.error)
  const [older, setOlder] = useState<{ items: ChatMessage[]; hasMore: boolean } | null>(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const list = useRef<ComponentRef<typeof ScrollView>>(null)
  const atEnd = useRef(true)

  const items = merge(older?.items ?? [], page.data?.items ?? [])
  const hasMore = older ? older.hasMore : !!page.data?.hasMore
  const newest = items.at(-1)?.createdAt

  // No banner for this chat while it is on the screen.
  useEffect(() => {
    if (!focused) return
    openChat.id = id
    return () => { if (openChat.id === id) openChat.id = null }
  }, [focused, id])

  // Read up to the newest message while it is on the screen.
  const readUpTo = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!focused || !newest || readUpTo.current === newest) return
    readUpTo.current = newest
    markRead(id).then(() => {
      void client.invalidateQueries({ queryKey: chatsKey })
      void client.invalidateQueries({ queryKey: chatsUnreadKey })
    }, () => undefined)
  }, [focused, newest, id, client])

  const loadOlder = async () => {
    const first = items[0]
    if (!first || loadingOlder) return
    setLoadingOlder(true)
    try {
      const got = await olderMessages(id, first.createdAt)
      setOlder((o) => ({ items: merge(got.items, o?.items ?? []), hasMore: got.hasMore }))
    } catch { toastError('Older messages did not load. Try again.') } finally { setLoadingOlder(false) }
  }

  const gone = hasCode(info.error, 'CHAT_NOT_FOUND') || hasCode(page.error, 'CHAT_NOT_FOUND')
  const chat = info.data
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'web'} style={[s.fill, { paddingTop: top }]}>
      <Head chat={chat} me={me?.id} />
      {chat && <Strip chat={chat} me={me?.id} />}
      {gone
        ? <View style={{ padding: 20 }}><Empty icon={MessageCircle} title="This chat is closed" text="You are no longer in this circle, or you cannot message this person." /></View>
        : page.isPending
          ? <View style={{ padding: 20 }}><Loading rows={5} height={44} /></View>
          : <ScrollView
              ref={list}
              style={s.fill}
              contentContainerStyle={s.list}
              keyboardShouldPersistTaps="handled"
              onScroll={(e) => { const n = e.nativeEvent; atEnd.current = n.contentOffset.y + n.layoutMeasurement.height >= n.contentSize.height - 80 }}
              scrollEventThrottle={100}
              onContentSizeChange={() => { if (atEnd.current) list.current?.scrollToEnd({ animated: false }) }}
            >
              {hasMore && (
                <Press onPress={() => void loadOlder()} disabled={loadingOlder} style={s.older}>
                  {loadingOlder ? <ActivityIndicator color={color.ink} /> : <T s={14} w={7} c={color.acc}>Earlier messages</T>}
                </Press>
              )}
              {items.length === 0 && <T c={color.mute} center style={{ marginTop: 'auto', paddingVertical: 20 }}>Say hi to {chat ? (chat.kind === 'HOMIES' ? 'your homies' : firstName(chat.person?.name ?? null)) : 'them'}</T>}
              {items.map((m, i) => {
                if (m.kind === 'SYSTEM') return <T key={m.messageId} s={14} c={color.mute} center style={{ paddingVertical: 8 }}>{m.body}</T>
                const prev = items[i - 1]
                const named = chat?.kind === 'HOMIES' && !m.isMine && (prev?.sender?.userId !== m.sender?.userId || prev?.kind === 'SYSTEM')
                return (
                  <Fragment key={m.messageId}>
                    {named && <T s={14} c={color.mute} style={{ marginTop: 8, marginLeft: 14 }}>{firstName(m.sender?.name ?? null)}</T>}
                    <Bubble m={m} chatId={id} />
                  </Fragment>
                )
              })}
            </ScrollView>}
      {!gone && chat && <Bar chatId={id} homies={chat.kind === 'HOMIES'} placeholder={chat.kind === 'HOMIES' ? 'Message homies' : `Message ${firstName(chat.person?.name ?? null)}`} onSent={() => { atEnd.current = true }} bottom={bottom} />}
      {!chat && !gone && <View style={{ height: bottom }} />}
      {/* The header of the chat may change when someone joins or leaves. */}
      {focused && <Refresher chatId={id} newest={newest} />}
    </KeyboardAvoidingView>
  )
}

/** Asks for the header again when new messages come, so names and sizes stay right. */
function Refresher({ chatId, newest }: { chatId: string; newest?: string }) {
  const client = useQueryClient()
  useEffect(() => { if (newest) void client.invalidateQueries({ queryKey: chatInfoKey(chatId) }) }, [newest, chatId, client])
  return null
}

function Head({ chat, me }: { chat?: ChatSummary; me?: string }) {
  const homies = chat?.kind === 'HOMIES'
  const open = () => { if (!chat) return; if (homies) router.push('/homies'); else if (chat.person) router.push({ pathname: '/people/[id]', params: { id: chat.person.userId } }) }
  return (
    <View style={s.head}>
      <Ib n="back" t="Back" on={goBack} />
      <Pressable accessibilityRole="button" accessibilityLabel={chat ? `${chatName(chat, me)}. Open` : 'Chat'} onPress={open} style={s.who}>
        {chat && (homies ? <Duo people={chat.people} size={34} /> : <Avatar name={chat.person?.name ?? null} url={chat.person?.avatarUrl} size={32} />)}
        <View style={{ flexShrink: 1 }}>
          <T w={7} numberOfLines={1}>{chat ? chatName(chat, me) : ''}</T>
          {homies && <T s={13} c={color.mute}>{chat.size} in the circle</T>}
        </View>
      </Pressable>
      <View style={{ width: 44 }} />
    </View>
  )
}

/** The streak these people keep together: the homie streak, or the streak with one friend. */
function Strip({ chat, me }: { chat: ChatSummary; me?: string }) {
  const circles = useCircles(chat.kind === 'HOMIES')
  const buddies = useBuddies()
  const invite = useInviteBuddy(() => toast(`${firstName(chat.person?.name ?? null)} will get your invite`))
  if (chat.kind === 'HOMIES') {
    const c = circles.data && [circles.data.circle, ...circles.data.memberOf].find((x) => x.owner.userId === chat.owner?.userId)
    if (!c) return null
    return <Day n={c.streak.current} what="day homie streak" sub={c.complete ? 'Circle complete today' : `${c.done} of ${c.total} in today`} onPress={() => router.push('/homies')} />
  }
  const other = chat.person
  if (!other || !buddies.data) return null
  const name = firstName(other.name)
  const pair = buddies.data.items.find((b) => b.partner.userId === other.userId)
  if (pair) {
    const sub = pair.meToday && pair.partnerToday ? 'You both checked in today' : pair.partnerToday ? `${name} is in. Your turn` : pair.meToday ? `Waiting for ${name}` : 'Both of you check in to keep it'
    return <Day n={pair.current} what="day streak together" sub={sub} onPress={() => router.push('/buddies')} />
  }
  if (buddies.data.incoming.some((i) => i.person.userId === other.userId)) {
    return <View style={[s.strip, { backgroundColor: color.soft }]}><T w={7} style={{ flex: 1 }}>{name} wants a streak with you</T><Btn h t="Answer" on={() => router.push('/buddies')} /></View>
  }
  if (buddies.data.outgoing.some((i) => i.person.userId === other.userId)) return <View style={[s.strip, { backgroundColor: color.soft }]}><T c={color.mute}>Streak invite sent</T></View>
  if (!me) return null
  return <View style={[s.strip, { backgroundColor: color.soft }]}><T w={7} style={{ flex: 1 }}>Start a streak with {name}</T><Btn h t="Invite" disabled={invite.isPending} on={() => invite.mutate(other.userId)} /></View>
}

function Day({ n, what, sub, onPress }: { n: number; what: string; sub: string; onPress: () => void }) {
  return (
    <Press small={0.98} onPress={onPress} style={[s.strip, { backgroundColor: color.soft }]} accessibilityLabel={`${n} ${what}. ${sub}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><T s={30} w={8}>{n}</T><Db s={26} /></View>
      <View style={{ flex: 1 }}><T w={7}>{what}</T><T s={14} c={color.mute}>{sub}</T></View>
    </Press>
  )
}

function Bubble({ m, chatId }: { m: ChatMessage; chatId: string }) {
  const mine = m.isMine
  const box = [s.bubble, mine ? s.mine : s.theirs]
  if (m.kind === 'TEXT') return <View style={[box, { backgroundColor: mine ? color.lav : color.soft }]}><T>{m.body}</T></View>
  const p = m.photo!
  const open = () => router.push({ pathname: '/snap', params: { chatId, messageId: m.messageId } })
  if (p.gone) return <View style={[box, s.outline]}><T c={color.mute}>{p.viewOnce && !mine ? 'Opened' : m.kind === 'VIDEO' ? 'Video gone' : 'Photo gone'}</T></View>
  if (m.kind === 'VIDEO') {
    return (
      <Press onPress={open} style={[box, { backgroundColor: mine ? color.lav : color.soft }]} accessibilityLabel={`Video${m.body ? `: ${m.body}` : ''}. ${timeLeft(p.expiresAt)}`}>
        <T w={7}>▶ Video <T s={14} c={mine ? color.inkSoft : color.mute}>{timeLeft(p.expiresAt)}</T></T>
        {!!m.body && <T>{m.body}</T>}
      </Press>
    )
  }
  // A photo for everyone in the circle shows as a picture; a one-time photo shows only as a label until it is opened.
  if (!p.viewOnce && p.url) {
    const size = fitWithin({ width: p.width, height: p.height }, 220) ?? { width: p.width, height: p.height }
    return (
      <Press onPress={open} accessibilityLabel={`Photo, ${timeLeft(p.expiresAt)}`} style={[mine ? s.mine : s.theirs, { gap: 4 }]}>
        <Image source={p.url} contentFit="cover" style={{ width: size.width, height: size.height, borderRadius: 18, backgroundColor: color.line }} />
        <T s={12} c={color.mute} style={{ alignSelf: mine ? 'flex-end' : 'flex-start' }}>{timeLeft(p.expiresAt)}</T>
      </Press>
    )
  }
  const fresh = !mine && !p.opened
  const label = mine ? (p.opened ? 'Opened' : 'Photo sent') : 'Photo, tap to open once'
  return (
    <Press onPress={open} disabled={mine && !p.url} style={[box, { backgroundColor: mine ? color.lav : color.soft, borderWidth: fresh ? 1.5 : 0, borderColor: color.acc }]} accessibilityLabel={`${label}. ${timeLeft(p.expiresAt)}`}>
      <T w={7} c={fresh ? color.acc : color.ink}>{label} <T s={14} c={mine ? color.inkSoft : color.mute}>{timeLeft(p.expiresAt)}</T></T>
    </Press>
  )
}

/** Write, or send a photo. A photo goes to the photo store first, then into the chat. */
function Bar({ chatId, homies, placeholder, onSent, bottom }: { chatId: string; homies: boolean; placeholder: string; onSent: () => void; bottom: number }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const send = useSend(chatId, onSent)
  const say = () => {
    const body = text.trim()
    if (!body || send.isPending) return
    send.mutate({ text: body }, { onSuccess: () => setText('') })
  }
  const photo = async (from: PhotoSource) => {
    setBusy(true)
    try {
      const picked = await pickPhoto(from)
      if (!picked) return
      if ('problem' in picked) return toastError(picked.problem)
      const uploaded = await uploadPhoto(picked, 'CHAT')
      await send.mutateAsync({ photo: uploaded })
    } catch (e) {
      if (!send.isError) toastError(e instanceof Error && e.message ? e.message : 'The photo was not sent. Try again.')
    } finally { setBusy(false) }
  }
  return (
    <View style={[s.bar, { paddingBottom: Math.max(bottom, 10) }]}>
      {busy
        ? <View style={s.busy}><ActivityIndicator color={color.ink} /></View>
        : <>
            {homies
              ? <Ib n="cam" t="Open the camera" on={() => router.push({ pathname: '/camera', params: { to: 'chat', chatId } })} />
              : Platform.OS !== 'web' && <Ib n="cam" t="Take a photo" on={() => void photo('camera')} />}
            <Ib n="img" t="Send a photo" on={() => void photo('library')} />
          </>}
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={color.mute}
        accessibilityLabel={placeholder}
        maxLength={1000}
        multiline
        maxFontSizeMultiplier={1.5}
        style={[s.field, { backgroundColor: color.soft }]}
      />
      <Ib n="send" t="Send" c={text.trim() ? color.acc : color.mute} on={say} />
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.app },
  head: { flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 8 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 44 },
  strip: { marginHorizontal: 16, marginBottom: 6, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 12 },
  list: { flexGrow: 1, justifyContent: 'flex-end', gap: 6, paddingHorizontal: 16, paddingVertical: 12 },
  older: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  bubble: { maxWidth: '78%', borderRadius: 22, paddingHorizontal: 15, paddingVertical: 10 },
  mine: { alignSelf: 'flex-end' },
  theirs: { alignSelf: 'flex-start' },
  outline: { borderWidth: 1, borderColor: color.line },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, paddingLeft: 6, paddingRight: 6, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line, backgroundColor: color.app },
  busy: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  field: { flex: 1, minHeight: 44, maxHeight: 120, fontFamily: font.medium, fontSize: 16, color: color.ink, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11 },
})
