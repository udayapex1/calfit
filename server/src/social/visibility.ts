import { istDateString } from '../common/profile/age.js';
import type { Prisma } from '../generated/prisma/client.js';
import { SOCIAL_MIN_AGE } from './social.constants.js';

// Who may see whom. Every social query is built from these pieces, so the rules live in one place.

// The latest date of birth of someone who is 18 on this day. On 29 February that is 28 February 18 years earlier:
// a 29 February birthday counts from 1 March in other years (see ageInYears).
export function adultBornBy(today: string = istDateString()): Date {
  const year = Number(today.slice(0, 4)) - SOCIAL_MIN_AGE;
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return new Date(`${year}${rest}T00:00:00.000Z`);
}

// An adult with an active account and a finished profile, with no block either way. Nobody else is ever shown.
export const reachable = (me: string): Prisma.UserWhereInput => ({
  status: 'ACTIVE',
  profileCompletedAt: { not: null },
  username: { not: null },
  dateOfBirth: { lte: adultBornBy() },
  blocking: { none: { blockedId: me } },
  blockedBy: { none: { blockerId: me } },
});

export const followedBy = (me: string): Prisma.UserWhereInput => ({ followers: { some: { followerId: me, status: 'ACCEPTED' } } });

// Friends follow each other.
export const friendOf = (me: string): Prisma.UserWhereInput => ({
  followers: { some: { followerId: me, status: 'ACCEPTED' } },
  following: { some: { followingId: me, status: 'ACCEPTED' } },
});

export const inMyGyms = (me: string): Prisma.UserWhereInput => ({
  gymMemberships: { some: { status: 'ACTIVE', gym: { members: { some: { userId: me, status: 'ACTIVE' } } } } },
});

const achievements: Prisma.PostWhereInput = { kind: { in: ['RECORD', 'BADGE'] } };

// What people write themselves. Writing it is sharing it, so no setting applies.
const written = { kind: 'POST' } satisfies Prisma.PostWhereInput;

const live: Prisma.PostWhereInput = { status: 'ACTIVE', deletedAt: null };

// What a gym's owner posts as the gym: its members see it, however they set up their own sharing.
export const fromMyGyms = (me: string): Prisma.PostWhereInput => ({
  kind: 'GYM',
  gym: { members: { some: { userId: me, status: 'ACTIVE' } } },
});
const mine = (me: string): Prisma.PostWhereInput => ({ authorId: me });
const fromFriends = (me: string): Prisma.PostWhereInput => ({
  kind: 'CHECK_IN',
  author: { ...reachable(me), ...friendOf(me), shareCheckIns: true },
});

// The posts of people I follow, my own, and those of my gyms.
export const followingFeed = (me: string): Prisma.PostWhereInput => ({
  ...live,
  OR: [
    { ...mine(me), kind: { not: 'GYM' } },
    fromMyGyms(me),
    { ...written, author: { ...reachable(me), ...followedBy(me) } },
    { ...achievements, author: { ...reachable(me), ...followedBy(me), shareAchievements: true } },
    fromFriends(me),
  ],
});

// Posts and new records of people with a public profile in my gyms, and what my gyms post.
export const gymFeed = (me: string): Prisma.PostWhereInput => ({
  ...live,
  OR: [
    {
      author: { ...inMyGyms(me), OR: [{ id: me }, { ...reachable(me), privacy: 'PUBLIC' }] },
      OR: [written, { kind: 'RECORD', author: { OR: [{ id: me }, { shareAchievements: true }] } }],
    },
    fromMyGyms(me),
  ],
});

// Any post I may open, like or report.
export const visiblePosts = (me: string): Prisma.PostWhereInput => ({
  ...live,
  OR: [
    mine(me),
    fromMyGyms(me),
    { ...written, author: { ...reachable(me), OR: [{ privacy: 'PUBLIC' }, followedBy(me)] } },
    { ...achievements, author: { ...reachable(me), shareAchievements: true, OR: [{ privacy: 'PUBLIC' }, followedBy(me)] } },
    fromFriends(me),
  ],
});

// Comments I may read on a post I may open: not those of people blocked either way or suspended.
export const visibleComments = (me: string): Prisma.CommentWhereInput => ({
  status: 'ACTIVE',
  deletedAt: null,
  author: { OR: [{ id: me }, reachable(me)] },
});
