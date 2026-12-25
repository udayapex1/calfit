import { router, useLocalSearchParams } from 'expo-router'
import { BadgeCheck, Ban, Dumbbell, Ellipsis, Flag, Flame, Lock, MessageCircle, PartyPopper, Swords, UserMinus, Users } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { useOpenDirect } from '@/api/chat'
import { useCircles, useInviteHomie } from '@/api/circle'
import { useBlock, useCheer, usePerson, usePersonPosts, useRemoveFollower } from '@/api/social'
import { useBuddies, useInviteBuddy } from '@/api/together'
import type { PersonProfile } from '@/api/types'
import { goBack, ListScreen } from '@/components/Screen'
import { Confirm, Sheet } from '@/components/Sheet'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Button, Card, IconButton, Row, RowIcon, Section, Split, Stat, Tag } from '@/components/ui'
import { RequestActions } from '@/features/social/ExploreScreen'
import { FollowButton } from '@/features/social/FollowButton'
import { PostCard } from '@/features/social/PostCard'
import { ReportSheet } from '@/features/social/ReportSheet'
import { firstName } from '@/lib/format'
import { CHEERS, relationText } from '@/lib/social'
import { setText } from '@/lib/workout'
import { toast } from '@/state/toast'
import { color } from '@/theme'

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const query = usePerson(id)
  const posts = usePersonPosts(id)
  const [menu, setMenu] = useState(false)
  const p = query.data
  return <>
    <ListScreen
      back gap={12} list={{ ...posts, refetch: async (o) => { void query.refetch(); return posts.refetch(o) } }} keyOf={(x) => x.postId} row={(x) => <PostCard post={x} />}
      right={p && !p.relation.isMe ? <IconButton icon={Ellipsis} label={`More about ${p.name}`} onPress={() => setMenu(true)} /> : undefined}
      top={<Loaded query={query} rows={3} height={110}>{(profile) => <Top p={profile} />}</Loaded>}
      empty={p && !p.canSeeActivity ? { icon: Lock, title: 'This profile is private', text: `Follow ${firstName(p.name)} to see records and activity.` } : { icon: Dumbbell, title: 'No activity yet' }}
    />
    {p && !p.relation.isMe && <Menu p={p} open={menu} onClose={() => setMenu(false)} />}
  </>
}

function Top({ p }: { p: PersonProfile }) {
  const [cheering, setCheering] = useState(false)
  const cheer = useCheer(() => { setCheering(false); toast(`${firstName(p.name)} will get it on their phone`) })
  const { relation, stats } = p
  const open = (side: 'followers' | 'following') => router.push({ pathname: '/people/connections', params: { id: p.userId, side, ...(relation.isMe ? {} : { name: p.name ?? '' }) } })
  const known = relationText(relation)
  return <>
    <Card tone="lav" style={{ gap: 14, borderRadius: 32 }}>
      <View style={s.who}>
        <Avatar name={p.name} url={p.avatarUrl} size={64} ring />
        <View style={{ flex: 1 }}>
          <Text v="heading">{p.name}</Text>
          <Text v="small" c={color.inkSoft}>@{p.username}{p.gyms.length ? ` · ${p.gyms.map((g) => g.name).join(', ')}` : ''}</Text>
        </View>
      </View>
      {!!p.bio && <Text>{p.bio}</Text>}
      {(known || p.isPrivate) && <View style={{ flexDirection: 'row', gap: 6 }}>{known && <Tag label={known} />}{p.isPrivate && <Tag label="Private profile" icon={Lock} />}</View>}
      <View style={{ flexDirection: 'row', gap: 24 }}>
        {(['followers', 'following'] as const).map((side) => (
          <Pressable key={side} accessibilityRole="link" hitSlop={8} onPress={() => open(side)} style={({ pressed }) => [s.count, pressed && { opacity: 0.6 }]}>
            <Text v="strong" num>{side === 'followers' ? p.followersCount : p.followingCount}</Text><Text c={color.inkSoft}>{side === 'following' ? 'following' : p.followersCount === 1 ? 'follower' : 'followers'}</Text>
          </Pressable>
        ))}
      </View>
      {!relation.isMe && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <FollowButton person={p} />
          <CircleButton p={p} />
          <MessageButton p={p} />
          {relation.friends && <Button variant="light" icon={PartyPopper} label={p.canCheer ? 'Cheer' : 'Cheered today'} disabled={!p.canCheer} onPress={() => setCheering(true)} />}
        </View>
      )}
      {relation.friends && <Together p={p} />}
    </Card>
    {relation.requestedMe && <Row tone="lemon" left={<RowIcon icon={Lock} tone="white" />} title={`${firstName(p.name)} wants to follow you`} actions={<RequestActions person={p} />} />}
    {stats && <>
      <Split>
        <Stat narrow tone="sun" value={String(stats.currentStreak)} label="Day streak" />
        <Stat narrow value={String(stats.longestStreak)} label="Longest" />
        <Stat narrow value={String(stats.badges.length)} label={stats.badges.length === 1 ? 'Badge' : 'Badges'} />
      </Split>
      {stats.records.length > 0 && (
        <Section title="Records">
          <Card style={{ gap: 12 }}>
            {stats.records.map((r) => (
              <View key={r.exercise} style={s.who}><Text style={{ flex: 1 }}>{r.name}</Text>{r.verified && <BadgeCheck size={19} color={color.ink} fill={color.mint} accessibilityLabel="Verified" />}<Text v="strong" num>{setText(r)}</Text></View>
            ))}
          </Card>
        </Section>
      )}
    </>}
    {p.canSeeActivity && <Text v="heading">Activity</Text>}
    <Sheet open={cheering} onClose={() => setCheering(false)} title={`Cheer ${firstName(p.name)}`}>
      <Text c={color.mute}>Pick one. You can cheer each friend once a day.</Text>
      <View style={{ gap: 8 }}>{CHEERS.map((c) => <Button key={c.kind} variant="light" label={c.label} busy={cheer.isPending && cheer.variables.kind === c.kind} disabled={cheer.isPending} onPress={() => cheer.mutate({ userId: p.userId, kind: c.kind })} />)}</View>
    </Sheet>
  </>
}

/** A chat with friends, homies and streak partners. The server decides; this only hides it where it would say no. */
function MessageButton({ p }: { p: PersonProfile }) {
  const { data: me } = useMe()
  const adult = me?.ageGroup === 'ADULT'
  const circles = useCircles(adult)
  const buddies = useBuddies()
  const open = useOpenDirect((chat) => router.push({ pathname: '/chat/[id]', params: { id: chat.chatId } }))
  if (!adult) return null
  const homie = !!circles.data && [circles.data.circle, ...circles.data.memberOf].some((c) => c.people.some((x) => x.person.userId === p.userId))
  const partner = buddies.data?.items.some((b) => b.partner.userId === p.userId)
  if (!p.relation.friends && !homie && !partner) return null
  return <Button variant="light" icon={MessageCircle} label="Message" busy={open.isPending} onPress={() => open.mutate(p.userId)} />
}

/** Into my circle of homies: they get an invite and must say yes. */
function CircleButton({ p }: { p: PersonProfile }) {
  const { data: me } = useMe()
  const circles = useCircles(me?.ageGroup === 'ADULT')
  const invite = useInviteHomie(() => toast(`${firstName(p.name)} will get your invite on their phone`))
  if (me?.ageGroup !== 'ADULT' || !circles.data) return null
  const homie = circles.data.circle.people.some((x) => x.person.userId === p.userId)
  const sent = circles.data.invited.some((i) => i.person.userId === p.userId)
  const asked = circles.data.incoming.some((i) => i.person.userId === p.userId)
  if (homie) return <Button variant="light" icon={Users} label="In your circle" onPress={() => router.push('/homies')} />
  return <Button variant="light" icon={Users} label={asked ? 'Answer circle invite' : sent ? 'Circle invite sent' : 'Add to circle'} disabled={sent} busy={invite.isPending} onPress={() => (asked ? router.push('/homies') : invite.mutate(p.userId))} />
}

/** Streak together and a challenge, between friends. */
function Together({ p }: { p: PersonProfile }) {
  const buddies = useBuddies()
  const invite = useInviteBuddy(() => toast(`${firstName(p.name)} will get your invite on their phone`))
  const pair = buddies.data?.items.find((b) => b.partner.userId === p.userId)
  const sent = buddies.data?.outgoing.some((i) => i.person.userId === p.userId)
  const asked = buddies.data?.incoming.some((i) => i.person.userId === p.userId)
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {pair
        ? <Button variant="soft" icon={Flame} label={`${pair.current} ${pair.current === 1 ? 'day' : 'days'} together`} onPress={() => router.push('/buddies')} />
        : <Button variant="soft" icon={Flame} label={asked ? 'Answer streak invite' : sent ? 'Invite sent' : 'Start a streak together'} disabled={sent || !buddies.data} busy={invite.isPending}
            onPress={() => (asked ? router.push('/buddies') : invite.mutate(p.userId))} />}
      <Button variant="soft" icon={Swords} label="Challenge" onPress={() => router.push({ pathname: '/challenges/new', params: { userId: p.userId } })} />
    </View>
  )
}

function Menu({ p, open, onClose }: { p: PersonProfile; open: boolean; onClose: () => void }) {
  const [step, setStep] = useState<'block' | 'report' | null>(null)
  const done = () => { setStep(null); onClose() }
  const block = useBlock(() => { done(); toast(`${p.name} is blocked`); goBack() })
  const remove = useRemoveFollower(() => { done(); toast(`${p.name} does not follow you any more`) })
  return <>
    <Sheet open={open && !step} onClose={onClose} title={p.name ?? ''}>
      <View style={{ gap: 8 }}>
        {p.relation.followsMe && <Button variant="light" icon={UserMinus} label="Remove from my followers" busy={remove.isPending} onPress={() => remove.mutate(p.userId)} />}
        <Button variant="light" icon={Flag} label="Report" onPress={() => setStep('report')} />
        <Button variant="danger" icon={Ban} label="Block" onPress={() => setStep('block')} />
      </View>
    </Sheet>
    <ReportSheet open={open && step === 'report'} onClose={done} about="people" id={p.userId} />
    <Confirm open={open && step === 'block'} onClose={done} title={`Block ${p.name}?`} text="You stop following each other and no longer see each other in search, feeds or the leaderboard. They are not told. You can undo this under What you share." action="Block" danger busy={block.isPending} onConfirm={() => block.mutate({ userId: p.userId, on: true })} />
  </>
}

const s = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  count: { flexDirection: 'row', gap: 5, minHeight: 28, alignItems: 'center' },
})
