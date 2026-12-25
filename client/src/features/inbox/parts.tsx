import { StyleSheet, View } from 'react-native'

import type { ChatSummary, PersonName } from '@/api/types'
import { Avatar } from '@/components/ui'
import { firstName } from '@/lib/format'
import { color } from '@/theme'

export const nameOf = (p: PersonName | null | undefined) => p?.name ?? p?.username ?? 'Someone'

/** "Homies" for my own circle, "Asha's circle" for one I am in, the person for a one-to-one chat. */
export const chatName = (c: ChatSummary, me: string | undefined) =>
  c.kind === 'DIRECT' ? nameOf(c.person) : c.owner?.userId === me ? 'Homies' : `${firstName(c.owner?.name ?? null)}'s circle`

/** Hours or minutes until a photo is gone. */
export function timeLeft(expiresAt: string | null, now = Date.now()) {
  if (!expiresAt) return ''
  const min = Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 60_000))
  return min >= 60 ? `${Math.round(min / 60)}h left` : `${min}m left`
}

/** Two faces, one over the other: a group. */
export function Duo({ people, size = 46 }: { people: PersonName[]; size?: number }) {
  const [a, b] = people
  const small = Math.round(size * 0.68)
  return (
    <View style={{ width: size, height: size }}>
      {a && <View style={s.a}><Avatar name={a.name} url={a.avatarUrl} size={small} /></View>}
      {b && <View style={[s.b, { borderRadius: small }]}><Avatar name={b.name} url={b.avatarUrl} size={small} /></View>}
    </View>
  )
}

const s = StyleSheet.create({
  a: { position: 'absolute', top: 0, left: 0 },
  b: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2, borderColor: color.app },
})
