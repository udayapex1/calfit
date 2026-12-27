import { useQueryClient } from '@tanstack/react-query'
import { router, useIsFocused } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Users } from 'lucide-react-native'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'

import { useMe } from '@/api/auth'
import { useOpenDirect } from '@/api/chat'
import {
  communityKey, readGymChat, useCommunity, useCommunityMembers, useGroupChallenges, useGymChat, useRemoveGymMessage, useReportGymMessage, useSayInGym, useSetGymChat,
} from '@/api/community'
import type { CommunityMember, CommunityMessage, GroupChallenge } from '@/api/types'
import { Btn, Db, Ib, Ic, Nd, Pill, Press, Seg, T, Title } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Sheet } from '@/components/Sheet'
import { Empty, Loading } from '@/components/States'
import { Avatar } from '@/components/ui'
import { Duo, nameOf } from '@/features/inbox/parts'
import { ago } from '@/lib/dates'
import { firstName } from '@/lib/format'
import { useCurrent, useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color, font } from '@/theme'

type Tab = 'com' | 'ch' | 'mem'
const ROLE = { OWNER: 'Owner', TRAINER: 'Trainer', MEMBER: '' } as const

/** Your gym's community: one chat for everyone, group challenges, and the people who train there. */
export default function Community() {
  const gym = useCurrent()
  const gymId = useGymId()
  const { data: me } = useMe()
  const focused = useIsFocused()
  const [tab, setTab] = useState<Tab>('com')
  const [settings, setSettings] = useState(false)
  const page = useCommunity(me?.ageGroup === 'ADULT' ? gymId : undefined)
  const chat = useGymChat(page.data ? gymId : undefined, focused && tab === 'com')
  const members = useCommunityMembers(gymId, tab === 'mem' && !!page.data)
  const challenges = useGroupChallenges(gymId)
  const setChat = useSetGymChat(gymId ?? '', (on) => { setSettings(false); toast(on ? 'Members can write again' : 'Only you and trainers can write now') })

  if (me && me.ageGroup !== 'ADULT') {
    return <Screen><Title t={gym?.gymName ?? 'Your gym'} /><Empty icon={Users} title="For people aged 18 and over" text="The community chat and challenges are not open to younger members." /></Screen>
  }
  const c = page.data
  const refresh = () => { void page.refetch(); void chat.refetch(); void challenges.refetch(); if (tab === 'mem') void members.refetch() }
  return (
    <Screen refreshing={page.isRefetching} onRefresh={refresh}>
      <View style={{ gap: 10 }}>
        <View style={{ marginRight: -8 }}>
          <Title t={c?.gym.name ?? gym?.gymName ?? 'Your gym'} on={() => router.push('/gyms')}
            right={<>{c?.isOwner && <Ib n="cog" t="Community settings" on={() => setSettings(true)} />}<Ib n="find" t="Find people" on={() => router.push('/explore')} /></>} />
        </View>
        {c && (
          <Pressable onPress={() => setTab('mem')} accessibilityRole="button" style={s.mutuals}>
            {c.mutuals.people.length > 0 && <Duo people={c.mutuals.people} size={30} />}
            <T c={color.mute}>{c.mutuals.count > 0 && <T w={7}>{c.mutuals.count} {c.mutuals.count === 1 ? 'mutual' : 'mutuals'}, </T>}{c.memberCount} {c.memberCount === 1 ? 'member' : 'members'}</T>
          </Pressable>
        )}
        <Seg label="Show" v={tab} on={setTab} o={[['com', c?.chat.unread ? `Community · ${c.chat.unread}` : 'Community'], ['ch', 'Challenges'], ['mem', 'Members']]} />
      </View>

      {page.isPending ? <Loading rows={4} /> : !c ? <T c={color.mute} center style={{ padding: 30 }}>Your gym's community opens here once you join a gym.</T> : <>
        {tab === 'com' && <Wall gymId={c.gym.gymId} page={c} chat={chat.data?.items} loading={chat.isPending} focused={focused} />}
        {tab === 'ch' && <Challenges gymId={c.gym.gymId} items={challenges.data?.items} loading={challenges.isPending} />}
        {tab === 'mem' && (members.isPending ? <Loading rows={6} /> : <Members items={members.data?.items ?? []} />)}
      </>}

      <Sheet open={settings} onClose={() => setSettings(false)} title="Community chat">
        <T c={color.mute}>{c?.chat.allowed ? 'Everyone in the gym can write. Turn it off to keep the chat for you and your trainers.' : 'Only you and your trainers can write. Members can still read.'}</T>
        <Btn t={c?.chat.allowed ? 'Only owner and trainers' : 'Let members chat'} disabled={setChat.isPending} on={() => setChat.mutate(!c?.chat.allowed)} />
      </Sheet>
    </Screen>
  )
}

/** The gym chat as a wall: write at the top, newest first. */
function Wall({ gymId, page, chat, loading, focused }: { gymId: string; page: NonNullable<ReturnType<typeof useCommunity>['data']>; chat?: CommunityMessage[]; loading: boolean; focused: boolean }) {
  const client = useQueryClient()
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<CommunityMessage | null>(null)
  const say = useSayInGym(gymId, () => setText(''))
  const newest = chat?.at(-1)?.createdAt
  const readUpTo = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!focused || !newest || readUpTo.current === newest) return
    readUpTo.current = newest
    readGymChat(gymId).then(() => client.invalidateQueries({ queryKey: communityKey(gymId) }), () => undefined)
  }, [focused, newest, gymId, client])
  const send = () => { const t = text.trim(); if (t && !say.isPending) say.mutate(t) }
  return <>
    {page.notice && (
      <Press small={0.98} onPress={() => router.push('/notices')} style={[s.notice, { backgroundColor: color.lav }]} accessibilityLabel={`Notice: ${page.notice.title}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ic n="pin" s={18} /><T s={13} w={7}>From {page.gym.name} · {ago(page.notice.at)}</T></View>
        <T s={19} w={8}>{page.notice.title}</T>
        <T numberOfLines={3}>{page.notice.body}</T>
      </Press>
    )}
    {page.chat.canWrite
      ? (
        <View style={s.write}>
          <TextInput value={text} onChangeText={setText} placeholder="Message everyone" placeholderTextColor={color.mute} accessibilityLabel="Message everyone in the gym"
            maxLength={1000} multiline maxFontSizeMultiplier={1.5} style={[s.field, { backgroundColor: color.soft }]} />
          <Ib n="send" t="Send" c={text.trim() ? color.acc : color.mute} on={send} />
        </View>
      )
      : <T c={color.mute} center style={{ paddingVertical: 6 }}>Only the owner and trainers can write here right now.</T>}
    {loading ? <Loading rows={4} height={52} />
      : !chat?.length ? <T c={color.mute} center style={{ padding: 24 }}>Nothing here yet. Say hi to your gym.</T>
        : <View style={{ gap: 12 }}>{[...chat].reverse().map((m) => <Line key={m.messageId} m={m} onPress={() => setPicked(m)} />)}</View>}
    <MessageSheet gymId={gymId} m={picked} admin={page.isAdmin} onClose={() => setPicked(null)} />
  </>
}

function Line({ m, onPress }: { m: CommunityMessage; onPress: () => void }) {
  if (!m.sender) return <T s={14} c={color.mute} center>{m.body}</T>
  const tag = m.role && m.role !== 'MEMBER' ? `, ${ROLE[m.role].toLowerCase()}` : m.mutual ? ', mutual' : ''
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint="Message, report or remove" style={[s.line, m.isMine && { flexDirection: 'row-reverse' }]}>
      {!m.isMine && <Avatar name={m.sender.name} url={m.sender.avatarUrl} size={36} />}
      <View style={{ maxWidth: '80%', alignItems: m.isMine ? 'flex-end' : 'flex-start' }}>
        <T s={13} c={color.mute} style={{ paddingHorizontal: 12 }}>{m.isMine ? 'You' : firstName(m.sender.name)}{tag} · {ago(m.createdAt)}</T>
        <View style={[s.bubble, { backgroundColor: m.isMine ? color.lav : m.role && m.role !== 'MEMBER' ? color.pale : color.soft }]}><T>{m.body}</T></View>
      </View>
    </Pressable>
  )
}

function MessageSheet({ gymId, m, admin, onClose }: { gymId: string; m: CommunityMessage | null; admin: boolean; onClose: () => void }) {
  const remove = useRemoveGymMessage(gymId)
  const report = useReportGymMessage(gymId, () => { onClose(); toast('Reported and hidden') })
  const open = useOpenDirect((chat) => { onClose(); router.push({ pathname: '/chat/[id]', params: { id: chat.chatId } }) })
  return (
    <Sheet open={!!m} onClose={onClose} title={m?.isMine ? 'Your message' : nameOf(m?.sender)}>
      {m && <T>{m.body}</T>}
      {m && !m.isMine && m.sender && m.mutual && <Btn k="soft" t={`Message ${firstName(m.sender.name)}`} disabled={open.isPending} on={() => open.mutate(m.sender!.userId)} />}
      {m && !m.isMine && m.sender && <Btn k="soft" t="View profile" on={() => { onClose(); router.push({ pathname: '/people/[id]', params: { id: m.sender!.userId } }) }} />}
      {m && !m.isMine && <Btn k="soft" t="Report message" disabled={report.isPending} on={() => report.mutate(m.messageId)} />}
      {m && (m.isMine || admin) && <Btn k="soft" t="Remove message" disabled={remove.isPending} on={() => remove.mutate(m.messageId, { onSuccess: () => { onClose(); toast('Removed') } })} />}
    </Sheet>
  )
}

function Challenges({ gymId, items, loading }: { gymId: string; items?: GroupChallenge[]; loading: boolean }) {
  return <>
    <Btn t="Create challenge" on={() => router.push({ pathname: '/group-challenges/new', params: { gymId } })} />
    {loading ? <Loading rows={2} height={140} /> : !items?.length
      ? <View style={{ gap: 8, paddingVertical: 10 }}><T s={28} w={7}>{'Start one for\nthe whole gym'}</T><T c={color.mute}>Most check-ins towards a goal, or the best lift, for 7, 14 or 30 days. Everyone at your gym can join.</T></View>
      : items.map((x, i) => <ChallengeCard key={x.challengeId} c={x} dark={i === 0 && x.status === 'ACTIVE'} />)}
    <Btn k="soft" t="Challenge a friend 1:1" on={() => router.push('/challenges')} />
  </>
}

export function ChallengeCard({ c, dark }: { c: GroupChallenge; dark?: boolean }) {
  const len = 2 * Math.PI * 25
  const fg = dark ? color.onInk : color.ink
  const dim = dark ? color.onInkMute : color.mute
  const part = c.status === 'DONE' ? 0 : c.daysLeft / c.days
  return (
    <Press small={0.98} onPress={() => router.push({ pathname: '/group-challenges/[id]', params: { id: c.challengeId } })} style={[s.card, { backgroundColor: dark ? color.ink : color.soft }]} accessibilityLabel={`${c.title}. ${c.status === 'DONE' ? 'Ended' : `${c.daysLeft} days left`}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T s={19} w={8} c={fg}>{c.title}</T>
          <T s={14} c={dim} style={{ marginTop: 6 }}>{c.scope === 'GYM' ? c.gymName ?? 'Your gym' : `${firstName(c.creator.name)}'s friends`}, {c.status === 'DONE' ? 'ended' : `${c.daysLeft} ${c.daysLeft === 1 ? 'day' : 'days'} left`}</T>
        </View>
        <View style={s.dial}>
          <Svg width={60} height={60} style={StyleSheet.absoluteFill}>
            <Circle cx={30} cy={30} r={25} fill="none" stroke={dark ? '#ffffff1f' : color.app} strokeWidth={6} />
            {part > 0 && <Circle cx={30} cy={30} r={25} fill="none" stroke={color.lav} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${len * part} ${len}`} transform="rotate(-90 30 30)" />}
          </Svg>
          <T s={19} w={8} c={fg}>{c.status === 'DONE' ? '✓' : c.daysLeft}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Duo people={c.board.map((b) => b.person)} size={32} />
          <T s={14} c={dim}>{c.memberCount} in</T>
        </View>
        <View style={[s.chip, { backgroundColor: color.lav }]}><T s={14} w={7}>{c.joined ? 'Joined' : 'View'}</T></View>
      </View>
    </Press>
  )
}

function Members({ items }: { items: CommunityMember[] }) {
  const mutuals = items.filter((m) => m.mutual)
  const rest = items.filter((m) => !m.mutual)
  const Row = ({ m }: { m: CommunityMember }) => (
    <Press small={0.98} onPress={() => (m.isMe ? router.navigate('/member/me') : router.push({ pathname: '/people/[id]', params: { id: m.person.userId } }))} style={s.member}
      accessibilityLabel={`${m.isMe ? 'You' : nameOf(m.person)}, ${m.streak} day streak`}>
      <Avatar name={m.person.name} url={m.person.avatarUrl} size={46} />
      <View style={{ flex: 1 }}>
        <T w={7} numberOfLines={1}>{m.isMe ? 'You' : nameOf(m.person)}</T>
        {(ROLE[m.role] || m.inToday) && <T s={14} c={color.mute}>{[ROLE[m.role], m.inToday && 'In today'].filter(Boolean).join(', ')}</T>}
      </View>
      <Pill><View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Nd n={m.streak} /><Db s={14} /></View></Pill>
    </Press>
  )
  if (!items.length) return <T c={color.mute} center style={{ padding: 30 }}>Nobody here yet.</T>
  return <>
    {mutuals.length > 0 && <T s={14} w={7} c={color.mute}>Mutuals</T>}
    {mutuals.map((m) => <Row key={m.person.userId} m={m} />)}
    {mutuals.length > 0 && rest.length > 0 && <T s={14} w={7} c={color.mute}>Everyone else</T>}
    {rest.map((m) => <Row key={m.person.userId} m={m} />)}
  </>
}


const s = StyleSheet.create({
  mutuals: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  notice: { borderRadius: 26, padding: 20, gap: 6 },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  field: { flex: 1, minHeight: 44, maxHeight: 120, fontFamily: font.medium, fontSize: 16, color: color.ink, borderRadius: 22, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11 },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubble: { borderRadius: 22, paddingHorizontal: 15, paddingVertical: 10 },
  card: { borderRadius: 28, padding: 20 },
  dial: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
})
