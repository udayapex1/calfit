import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQueryClient } from '@tanstack/react-query'

import { chatKey, viewPhoto } from '@/api/chat'
import { hasCode } from '@/api/errors'
import type { ChatPage } from '@/api/types'
import { Ib, T } from '@/components/kit'
import { goBack } from '@/components/Screen'
import { timeLeft } from '@/features/inbox/parts'
import { firstName } from '@/lib/format'
import { color } from '@/theme'

/** A photo from a chat, full screen. A one-time photo is opened here once; after that it is gone. */
export default function Snap() {
  const { chatId, messageId } = useLocalSearchParams<{ chatId: string; messageId: string }>()
  const { top, bottom } = useSafeAreaInsets()
  const client = useQueryClient()
  const m = client.getQueryData<ChatPage>(chatKey(chatId))?.items.find((x) => x.messageId === messageId)
  const [url, setUrl] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    viewPhoto(chatId, messageId).then(
      (r) => { if (live) setUrl(r.url) },
      (e) => { if (live) setProblem(hasCode(e, 'PHOTO_GONE') ? 'This photo is gone.' : 'The photo did not open. Try again.') },
    )
    // When it closes, the chat shows the photo as opened.
    return () => { live = false; void client.invalidateQueries({ queryKey: chatKey(chatId) }) }
  }, [chatId, messageId, client])

  const who = m ? (m.isMine ? 'You' : firstName(m.sender?.name ?? null)) : ''
  const once = m?.photo?.viewOnce && !m.isMine
  return (
    <View style={[s.fill, { paddingTop: top, paddingBottom: bottom }]}>
      <View style={s.head}>
        <View style={{ flex: 1, paddingLeft: 12 }}>
          <T w={7} c={color.onInk}>{who}</T>
          <T s={14} c={color.onInkMute}>{once ? 'You can open this photo once' : timeLeft(m?.photo?.expiresAt ?? null)}</T>
        </View>
        <Ib n="x" t="Close" c={color.onInk} on={goBack} />
      </View>
      <View style={s.fill}>
        {url
          ? <Image source={url} contentFit="contain" style={s.fill} accessibilityLabel={`Photo from ${who}`} />
          : problem
            ? <View style={s.center}><T c={color.onInk} center>{problem}</T></View>
            : <View style={s.center}><ActivityIndicator color={color.onInk} /></View>}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: color.ink },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
})
