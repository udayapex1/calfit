import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Circle, Text as SvgText } from 'react-native-svg'

import { useDeletePost, useLike } from '@/api/social'
import type { FeedPost, PostRecord } from '@/api/types'
import { Db, Ib, Ic, T } from '@/components/kit'
import { Confirm } from '@/components/Sheet'
import { Avatar } from '@/components/ui'
import { ago } from '@/lib/dates'
import { plural } from '@/lib/format'
import { frameRatio, gain, postTitle } from '@/lib/social'
import { setText } from '@/lib/workout'
import { toast } from '@/state/toast'
import { color, font } from '@/theme'

import { openPerson } from './PersonRow'
import { ReportSheet } from './ReportSheet'

/** A new best lift: the lavender plate with the weight on it. */
export function RecordDisc({ r, size }: { r: Pick<PostRecord, 'weightKg' | 'name'>; size: number }) {
  const kg = r.weightKg == null ? '–' : String(Math.round(r.weightKg * 10) / 10)
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessibilityLabel={`${kg} kilograms, ${r.name}`}>
      <Circle cx={100} cy={106} r={86} fill="#8F74E3" fillOpacity={0.35} />
      <Circle cx={100} cy={100} r={87} fill="#211D2E" />
      {[84, 79.5, 57, 53].map((rr, i) => <Circle key={rr} cx={100} cy={100} r={rr} fill="none" stroke="#fff" strokeOpacity={i % 2 ? 0.05 : 0.16} />)}
      <Circle cx={100} cy={100} r={49} fill={color.lav} />
      <SvgText x={100} y={108} fontFamily={font.extra} fontSize={kg.length > 3 ? 34 : 44} textAnchor="middle" fill={color.ink}>{kg}</SvgText>
      <SvgText x={100} y={124} fontFamily={font.bold} fontSize={12} textAnchor="middle" fill={color.ink} fillOpacity={0.7}>kg</SvgText>
    </Svg>
  )
}

/** `alone`: on its own screen, where the whole text shows and the comments follow below. */
export function PostCard({ post, alone, onDeleted }: { post: FeedPost; alone?: boolean; onDeleted?: () => void }) {
  const [menu, setMenu] = useState(false)
  const like = useLike()
  const last = useRef(0)
  const remove = useDeletePost(() => { setMenu(false); toast('Post deleted'); onDeleted?.() })
  const { author, caption, photo, records, badge, likedByMe, likesCount, commentsCount } = post
  const open = alone ? undefined : () => router.push({ pathname: '/posts/[id]', params: { id: post.postId } })
  const gym = post.byGym
  const name = gym ? gym.name : post.isMine ? 'You' : (author.name ?? author.username ?? 'Someone')
  const hype = (on: boolean, level = 1) => {
    if (like.isPending) return
    if (on) void Haptics.impactAsync(level > 1 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    like.mutate({ postId: post.postId, on, level })
  }
  // Hold for more: 2 after a moment, 3 a little later. A plain tap turns it on or off.
  const held = useRef<{ level: number; timers: ReturnType<typeof setTimeout>[] }>({ level: 0, timers: [] })
  const [charging, setCharging] = useState(0)
  const pressIn = () => {
    held.current.level = 1
    const up = (n: number) => () => { held.current.level = n; setCharging(n); void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}) }
    held.current.timers = [setTimeout(up(2), 400), setTimeout(up(3), 900)]
  }
  const pressOut = () => {
    held.current.timers.forEach(clearTimeout)
    const n = held.current.level
    held.current.level = 0
    setCharging(0)
    if (n > 1) hype(true, n)
    else if (n === 1) hype(!likedByMe)
  }
  const shownHype = charging || post.myHype
  // A second tap within 300 ms hypes the post; one tap opens it.
  const tapMedia = () => {
    const t = Date.now()
    if (t - last.current < 300) { if (!likedByMe) hype(true); last.current = 0; return }
    last.current = t
  }
  const title = postTitle(post)
  const textOnly = (post.kind === 'POST' || post.kind === 'GYM') && !photo && !!caption
  return (
    <View style={{ gap: 10 }}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={[name, title, ago(post.createdAt)].filter(Boolean).join(', ')} accessibilityHint={gym ? 'Opens your gym' : 'Opens the profile'} onPress={() => (gym ? router.navigate('/member/community') : openPerson(author.userId))} style={({ pressed }) => [s.who, pressed && { opacity: 0.7 }]}>
          {gym ? <Avatar name={gym.name} url={gym.photoUrl} size={38} /> : <Avatar name={author.name} url={author.avatarUrl} size={38} />}
          <View style={{ flex: 1 }}>
            <T w={7} numberOfLines={1}>{name}</T>
            {!!title && <T s={14} c={color.mute} numberOfLines={1}>{title}</T>}
          </View>
        </Pressable>
        <T s={14} c={color.mute}>{ago(post.createdAt)}</T>
        <Ib n="more" t={post.isMine ? 'Delete this post' : 'Report this post'} on={() => setMenu(true)} style={{ marginLeft: -6 }} />
      </View>

      {textOnly
        ? <Pressable disabled={!open} onPress={open} style={[s.words, { backgroundColor: color.soft }]}><T s={21} w={8} style={{ lineHeight: 27 }} numberOfLines={alone ? undefined : 10}>{caption}</T></Pressable>
        : <>
            {photo && (
              <Pressable accessibilityRole="image" accessibilityLabel={`Photo by ${name === 'You' ? 'you' : name}. Tap twice to hype`} onPress={() => { tapMedia(); if (open) setTimeout(() => { if (last.current) { last.current = 0; open() } }, 310) }} style={s.media}>
                <Image source={photo.url} recyclingKey={photo.url} contentFit="cover" transition={200} style={{ width: '100%', aspectRatio: alone ? photo.width / photo.height : frameRatio(photo), backgroundColor: color.soft }} />
              </Pressable>
            )}
            {records.map((r) => (
              <View key={r.exercise} style={[s.media, s.pr, { backgroundColor: color.pale }]}>
                <RecordDisc r={r} size={132} />
                <View style={{ flex: 1 }}>
                  <T s={24} w={8} numberOfLines={2}>{r.name}</T>
                  <T s={14} w={7} c={color.inkSoft} style={{ marginTop: 4 }}>{setText(r)}{r.verified ? ', verified' : ''}</T>
                  <T s={14} c={color.inkSoft}>{gain(r)}</T>
                </View>
              </View>
            ))}
            {badge && (
              <View style={[s.media, s.streak]} accessible accessibilityLabel={`${badge.threshold} day streak, ${badge.name}`}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T s={58} w={8} c={color.onInk}>{badge.threshold}</T><Db s={34} dark /></View>
                  <T s={14} w={7} c={color.lav}>days in a row</T>
                </View>
                <Dots n={badge.threshold} />
              </View>
            )}
            {post.kind === 'CHECK_IN' && (
              <View style={[s.media, s.checkIn, { backgroundColor: color.soft }]}>
                <Ic n="pin" c={color.acc} s={30} />
                <T s={21} w={8} style={{ flex: 1 }} numberOfLines={2}>{post.gymName ?? 'At the gym'}</T>
              </View>
            )}
            {!!caption && <T style={{ paddingHorizontal: 6 }} numberOfLines={alone ? undefined : 6} onPress={open}>{caption}</T>}
          </>}

      <View style={s.actions}>
        <Pressable
          accessibilityRole="button" accessibilityState={{ selected: likedByMe }} accessibilityLabel={`Hype. ${plural(likesCount, 'hype')}`} hitSlop={4}
          accessibilityHint="Hold to hype harder" onPressIn={pressIn} onPressOut={pressOut} onAccessibilityTap={() => hype(!likedByMe)}
          style={({ pressed }) => [s.pill, { backgroundColor: color.soft }, (likedByMe || charging > 0) && { backgroundColor: color.lav }, pressed && { opacity: 0.75 }, charging > 0 && { transform: [{ scale: 1 + charging * 0.06 }] }]}
        >
          <Ic n="hype" s={21} />
          {likesCount > 0 && <T s={14} w={7}>{likesCount}</T>}
          {shownHype > 1 && <T s={13} w={8} c={color.acc}>×{shownHype}</T>}
        </Pressable>
        {!alone && (
          <Pressable accessibilityRole="button" accessibilityLabel={commentsCount ? plural(commentsCount, 'comment') : 'Comment'} hitSlop={4} onPress={open} style={({ pressed }) => [s.pill, { backgroundColor: color.soft }, pressed && { opacity: 0.75 }]}>
            <Ic n="msg" s={21} />
            {commentsCount > 0 && <T s={14} w={7}>{commentsCount}</T>}
          </Pressable>
        )}
      </View>
      {post.isMine
        ? <Confirm open={menu} onClose={() => setMenu(false)} title="Delete this post?" text={post.kind === 'POST' || post.kind === 'GYM' ? 'The post, its photo and its comments are deleted for everyone.' : 'It leaves the feed for everyone. Your record, badge or check-in stays.'} action="Delete post" danger busy={remove.isPending} onConfirm={() => remove.mutate(post.postId)} />
        : <ReportSheet open={menu} onClose={() => setMenu(false)} about="posts" id={post.postId} />}
    </View>
  )
}

/** Up to four weeks of days, filled. */
function Dots({ n }: { n: number }) {
  const z = Math.min(28, n)
  return (
    <View style={{ width: 11 * 7 + 8 * 6, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Array.from({ length: 28 }, (_, i) => <View key={i} style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: i === z - 1 ? color.white : color.lav, opacity: i < z ? 1 : 0.2 }} />)}
    </View>
  )
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { borderRadius: 26, padding: 20 },
  media: { borderRadius: 26, overflow: 'hidden' },
  pr: { height: 156, flexDirection: 'row', alignItems: 'center', gap: 18, paddingLeft: 14, paddingRight: 16 },
  streak: { height: 156, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, backgroundColor: color.ink },
  checkIn: { minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 22 },
  actions: { flexDirection: 'row', gap: 8 },
  pill: { height: 36, borderRadius: 99, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
})
