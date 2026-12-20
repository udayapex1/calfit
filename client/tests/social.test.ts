import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { FeedPost, Relation } from '../src/api/types.ts'
import { fitWithin, followLabel, frameRatio, gain, patchPost, postTitle } from '../src/lib/social.ts'

const none: Relation = { isMe: false, follow: 'NONE', followsMe: false, requestedMe: false, friends: false }
test('the follow button says what a tap does or where it stands', () => {
  assert.equal(followLabel({ isPrivate: false, relation: none }), 'Follow')
  assert.equal(followLabel({ isPrivate: false, relation: { ...none, followsMe: true } }), 'Follow back')
  assert.equal(followLabel({ isPrivate: true, relation: { ...none, followsMe: true } }), 'Ask to follow')
  assert.equal(followLabel({ isPrivate: true, relation: { ...none, follow: 'REQUESTED' } }), 'Requested')
})
test('the gain over the last record has no rounding noise', () => {
  assert.equal(gain({ weightKg: 82.6, previousKg: 80.1 }), '+2.5 kg')
  assert.equal(gain({ weightKg: 80, previousKg: 80 }), 'More reps')
  assert.equal(gain({ weightKg: 80, previousKg: null }), 'First record')
})
test('a post says what happened', () => {
  assert.equal(postTitle({ kind: 'CHECK_IN', records: [], badge: null }), 'checked in')
  assert.equal(postTitle({ kind: 'BADGE', records: [], badge: { code: 'STREAK_7', name: '7 Day Streak', threshold: 7 } }), 'earned the 7 Day Streak badge')
})
test('photos are scaled down, and cropped only when very tall or wide', () => {
  assert.equal(fitWithin({ width: 1600, height: 900 }, 1600), null)
  assert.deepEqual(fitWithin({ width: 4000, height: 3000 }, 1600), { width: 1600 })
  assert.deepEqual(fitWithin({ width: 3000, height: 4000 }, 1600), { height: 1600 })
  assert.equal(frameRatio({ width: 1200, height: 900 }), 4 / 3)
  assert.equal(frameRatio({ width: 900, height: 2000 }), 0.75)
})
test('patching one post leaves others and feeds without it alone', () => {
  const post = (postId: string) => ({ postId, likesCount: 0, likedByMe: false }) as FeedPost
  const data = { pages: [{ items: [post('a'), post('b')] }, { items: [post('c')] }] }
  assert.equal(patchPost(data, 'x', () => null), data)
  const liked = patchPost(data, 'c', (p) => ({ ...p, likedByMe: true }))
  assert.equal(liked?.pages[1]?.items[0]?.likedByMe, true)
  assert.equal(data.pages[1]?.items[0]?.likedByMe, false)
  assert.deepEqual(patchPost(data, 'a', () => null)?.pages[0]?.items.map((p) => p.postId), ['b'])
})
