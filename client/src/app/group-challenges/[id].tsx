import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { useDeleteGroupChallenge, useGroupChallenge, useJoinGroupChallenge } from '@/api/community'
import { Bar, Btn, T } from '@/components/kit'
import { goBack, Screen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Avatar } from '@/components/ui'
import { nameOf } from '@/features/inbox/parts'
import { firstName } from '@/lib/format'
import { toast } from '@/state/toast'
import { color } from '@/theme'

/** One group challenge: everyone in it, best first. */
export default function GroupChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const query = useGroupChallenge(id)
  const join = useJoinGroupChallenge(id)
  const [deleting, setDeleting] = useState(false)
  const remove = useDeleteGroupChallenge(id, () => { toast('Challenge deleted'); goBack() })
  const c = query.data
  const footer = c && c.status === 'ACTIVE'
    ? c.mine
      ? <Btn k="soft" t="Delete challenge" on={() => setDeleting(true)} />
      : <Btn k={c.joined ? 'soft' : 'lav'} t={c.joined ? 'Leave challenge' : 'Join challenge'} disabled={join.isPending} on={() => join.mutate(!c.joined, { onSuccess: () => toast(c.joined ? 'You left' : "You're in") })} />
    : undefined
  return (
    <Screen back footer={footer} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Loaded query={query} rows={4}>
        {(c) => {
          const top = c.kind === 'CHECK_INS' ? c.goal ?? 1 : Math.max(1, ...c.board.map((r) => r.value))
          return <>
            <View style={{ gap: 8 }}>
              <T s={34} w={8}>{c.title}</T>
              <T c={color.mute}>
                {c.scope === 'GYM' ? c.gymName ?? 'Your gym' : `${firstName(c.creator.name)}'s friends`}, {c.status === 'DONE' ? 'ended' : `${c.daysLeft} ${c.daysLeft === 1 ? 'day' : 'days'} left`}, {c.memberCount} in
              </T>
            </View>
            <View style={{ gap: 22 }}>
              {c.board.map((r, i) => (
                <View key={r.person.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <T w={8} c={color.mute} style={{ width: 22 }}>{i + 1}</T>
                  <Avatar name={r.person.name} url={r.person.avatarUrl} size={42} />
                  <View style={{ flex: 1, gap: 7 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <T w={7} numberOfLines={1} style={{ flex: 1 }}>{r.isMe ? 'You' : nameOf(r.person)}{r.reached ? ' ✓' : ''}</T>
                      <T s={14} c={color.mute}>{c.kind === 'CHECK_INS' ? `${r.value} of ${c.goal}` : r.text}</T>
                    </View>
                    <Bar p={Math.min(1, (c.kind === 'CHECK_INS' ? r.value : r.value) / top)} />
                  </View>
                </View>
              ))}
            </View>
            <T s={14} c={color.mute}>{c.kind === 'CHECK_INS' ? 'Only gym check-ins count, one a day.' : 'The best set logged during the challenge. Lifts the gym rejected do not count.'}</T>
          </>
        }}
      </Loaded>
      <Confirm open={deleting} onClose={() => setDeleting(false)} title="Delete this challenge?" text="It ends for everyone in it." action="Delete" danger busy={remove.isPending} onConfirm={() => remove.mutate()} />
    </Screen>
  )
}
