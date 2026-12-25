import { Search, Users } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { useMe } from '@/api/auth'
import { useAnswerCircle, useCancelCircleInvite, useCircles, useInviteHomie, useLeaveCircle, useRemoveHomie } from '@/api/circle'
import { useConnections, useSearchPeople, useSuggestions } from '@/api/social'
import type { PersonName } from '@/api/types'
import { Field } from '@/components/Form'
import { Btn, Db, Pill, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Confirm } from '@/components/Sheet'
import { Empty, Loaded } from '@/components/States'
import { Avatar, Row, Section } from '@/components/ui'
import { openPerson } from '@/features/social/PersonRow'
import { firstName } from '@/lib/format'
import { toast } from '@/state/toast'
import { color } from '@/theme'

const label = (p: PersonName) => p.name ?? p.username ?? 'Someone'

/** Who is in your circle, invites both ways, the circles you are in, and people to add. */
export default function Homies() {
  const { data: me } = useMe()
  const adult = me?.ageGroup === 'ADULT'
  const query = useCircles(adult)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [removing, setRemoving] = useState<PersonName | null>(null)
  const [leaving, setLeaving] = useState<PersonName | null>(null)
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(t) }, [text])
  const found = useSearchPeople(adult ? q : '')
  const following = useConnections(me?.id ?? '', 'following')
  const suggested = useSuggestions(adult)
  const invite = useInviteHomie(() => toast('Invite sent'))
  const answer = useAnswerCircle((yes) => toast(yes ? 'You joined the circle' : 'Invite declined'))
  const cancel = useCancelCircleInvite()
  const remove = useRemoveHomie(() => { setRemoving(null); toast('Removed from your circle') })
  const leave = useLeaveCircle(() => { setLeaving(null); toast('You left the circle') })

  if (me && !adult) return <Screen back title="Homies"><Empty icon={Users} title="For people aged 18 and over" text="Circles are not open to younger members. Your own streak works as always." /></Screen>
  return (
    <Screen back refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <View style={{ gap: 10 }}>
        <T s={32} w={7}>{"Who's in\nyour circle?"}</T>
        <T c={color.mute}>Add as many as you want. On days everyone checks in, the homie streak goes up by 1. If one misses, it goes back to 0. Days a homie's gym is closed don't count.</T>
      </View>
      <Loaded query={query} rows={3}>
        {(c) => {
          const homies = c.circle.people.filter((p) => !p.isMe)
          const inCircle = new Set([...homies.map((h) => h.person.userId), ...c.invited.map((i) => i.person.userId), me?.id])
          const candidates = (q.length >= 2 ? found.data?.items ?? [] : [...following.items, ...(suggested.data?.items ?? [])])
            .filter((p, i, all) => !inCircle.has(p.userId) && all.findIndex((x) => x.userId === p.userId) === i)
          return <>
            {c.incoming.length > 0 && (
              <Section title="Invites for you">
                {c.incoming.map((i) => (
                  <Row key={i.inviteId} left={<Avatar name={i.person.name} url={i.person.avatarUrl} />} title={label(i.person)} sub="Wants you in their circle" chevron={false} onPress={() => openPerson(i.person.userId)}
                    actions={<View style={{ flexDirection: 'row', gap: 6 }}>
                      <Btn h t="Join" disabled={answer.isPending} on={() => answer.mutate({ inviteId: i.inviteId, accept: true })} />
                      <Btn h k="soft" t="No" disabled={answer.isPending} on={() => answer.mutate({ inviteId: i.inviteId, accept: false })} />
                    </View>} />
                ))}
              </Section>
            )}
            <Section title={homies.length ? `Your homies (${homies.length})` : 'Your homies'}>
              {!homies.length && !c.invited.length && <T c={color.mute}>Nobody yet. Add people below. They join when they say yes.</T>}
              {homies.map((h) => (
                <Row key={h.person.userId} left={<Avatar name={h.person.name} url={h.person.avatarUrl} />} title={label(h.person)} sub={h.inToday ? 'In today' : 'Not in yet today'} chevron={false} onPress={() => openPerson(h.person.userId)}
                  actions={<Btn h k="soft" t="Remove" on={() => setRemoving(h.person)} />} />
              ))}
              {c.invited.map((i) => (
                <Row key={i.inviteId} left={<Avatar name={i.person.name} url={i.person.avatarUrl} />} title={label(i.person)} sub="Invited, waiting for a yes" chevron={false} onPress={() => openPerson(i.person.userId)}
                  actions={<Btn h k="soft" t="Cancel" disabled={cancel.isPending} on={() => cancel.mutate(i.inviteId)} />} />
              ))}
            </Section>
            {c.memberOf.length > 0 && (
              <Section title="Circles you're in">
                {c.memberOf.map((m) => (
                  <Row key={m.owner.userId} left={<Avatar name={m.owner.name} url={m.owner.avatarUrl} />} title={`${firstName(m.owner.name)}'s circle`}
                    sub={`${m.done} of ${m.total} in today`} chevron={false} onPress={() => openPerson(m.owner.userId)}
                    right={<Pill><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T s={14} w={7}>{m.streak.current}</T><Db s={14} /></View></Pill>}
                    actions={<Btn h k="soft" t="Leave" on={() => setLeaving(m.owner)} />} />
                ))}
              </Section>
            )}
            <Section title="Add people">
              <Field label="Find people" value={text} onChangeText={setText} placeholder="Name or username" autoCapitalize="none" autoCorrect={false} returnKeyType="search" maxLength={60} right={<Search size={20} color={color.mute} />} />
              {candidates.slice(0, 30).map((p) => (
                <Row key={p.userId} left={<Avatar name={p.name} url={p.avatarUrl} />} title={label(p)} sub={p.username ? `@${p.username}` : undefined} chevron={false} onPress={() => openPerson(p.userId)}
                  actions={<Btn h t="Add" disabled={invite.isPending} on={() => invite.mutate(p.userId)} />} />
              ))}
              {q.length >= 2 && found.data && !candidates.length && <T c={color.mute}>Nobody found. Their exact username always works.</T>}
            </Section>
          </>
        }}
      </Loaded>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing ? firstName(removing.name) : ''}?`} text="They leave your circle. They keep their own streak. If they have not checked in today, today can still complete, without +1." action="Remove" danger busy={remove.isPending} onConfirm={() => removing && remove.mutate(removing.userId)} />
      <Confirm open={!!leaving} onClose={() => setLeaving(null)} title={`Leave ${leaving ? firstName(leaving.name) : ''}'s circle?`} text="Your own streak stays. You can join again if they invite you." action="Leave" danger busy={leave.isPending} onConfirm={() => leaving && leave.mutate(leaving.userId)} />
    </Screen>
  )
}
