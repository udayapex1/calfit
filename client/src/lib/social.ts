import type { FeedPost, Person, Relation } from '../api/types.ts'

export const followLabel = ({ isPrivate, relation: r }: Pick<Person, 'isPrivate' | 'relation'>) =>
  r.follow === 'FOLLOWING' ? 'Following' : r.follow === 'REQUESTED' ? 'Requested' : isPrivate ? 'Ask to follow' : r.followsMe ? 'Follow back' : 'Follow'

export const relationText = (r: Relation) => (r.friends ? 'Friend' : r.followsMe ? 'Follows you' : null)

/** The first line of a post, after the person's name. */
export function postTitle(p: Pick<FeedPost, 'kind' | 'records' | 'badge'>) {
  if (p.kind === 'POST') return ''
  if (p.kind === 'GYM') return 'Your gym'
  if (p.kind === 'CHECK_IN') return 'checked in'
  if (p.kind === 'BADGE') return `earned the ${p.badge?.name ?? 'streak'} badge`
  return p.records.length > 1 ? `set ${p.records.length} new records` : 'set a new record'
}

/** Very tall or wide photos are cropped in the feed, so that one post never fills more than a screen. */
export const frameRatio = (p: { width: number; height: number }) => Math.min(1.9, Math.max(0.75, p.width / p.height))
/** The size to shrink a photo to. Small ones stay as they are. */
export function fitWithin({ width, height }: { width: number; height: number }, max: number) {
  if (Math.max(width, height) <= max) return null
  return width >= height ? { width: max } : { height: max }
}

/** "+5 kg" over the record before, "More reps" at the same weight, "First record" without one. */
export function gain(r: { weightKg: number; previousKg: number | null }) {
  if (r.previousKg === null) return 'First record'
  const up = Number((r.weightKg - r.previousKg).toFixed(2))
  return up > 0 ? `+${up} kg` : 'More reps'
}

interface Pages { pages: { items: FeedPost[] }[] }
/** Changes one post in every loaded page of a feed. The same object comes back when the post is not in it. */
export function patchPost<T extends Pages>(data: T | undefined, postId: string, change: (p: FeedPost) => FeedPost | null): T | undefined {
  if (!data?.pages.some((page) => page.items.some((p) => p.postId === postId))) return data
  return { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.flatMap((p) => { if (p.postId !== postId) return [p]; const next = change(p); return next ? [next] : [] }) })) }
}

export const CHEERS = [
  { kind: 'STRONG', label: 'Strong work! Keep it going.' },
  { kind: 'FIRE', label: 'You are on fire. Keep that streak alive!' },
  { kind: 'PROUD', label: 'Proud of you. See you at the gym!' },
  { kind: 'MISS_YOU', label: 'We miss you at the gym. Come back soon!' },
] as const
export const REPORT_REASONS = [
  { value: 'SPAM', label: 'Spam or fake lifts' },
  { value: 'INAPPROPRIATE', label: 'Not appropriate' },
  { value: 'HARASSMENT', label: 'Harassment' },
  { value: 'FAKE_ACCOUNT', label: 'Fake account' },
  { value: 'OTHER', label: 'Something else' },
] as const
