import type { Prisma } from '../generated/prisma/client.js';

// How another person is shown. No phone number, e-mail address or date of birth, ever.
export const personSelect = (me: string) =>
  ({
    id: true,
    name: true,
    username: true,
    avatarUrl: true,
    privacy: true,
    followers: { where: { followerId: me }, select: { status: true } },
    following: { where: { followingId: me }, select: { status: true } },
  }) satisfies Prisma.UserSelect;

type PersonRow = Prisma.UserGetPayload<{ select: ReturnType<typeof personSelect> }>;

export function toPerson(me: string, u: PersonRow) {
  const mine = u.followers[0]?.status;
  const theirs = u.following[0]?.status;
  return {
    userId: u.id,
    name: u.name,
    username: u.username,
    avatarUrl: u.avatarUrl,
    isPrivate: u.privacy === 'PRIVATE',
    relation: {
      isMe: u.id === me,
      follow: mine === 'ACCEPTED' ? ('FOLLOWING' as const) : mine === 'PENDING' ? ('REQUESTED' as const) : ('NONE' as const),
      followsMe: theirs === 'ACCEPTED',
      requestedMe: theirs === 'PENDING',
      friends: mine === 'ACCEPTED' && theirs === 'ACCEPTED',
    },
  };
}
export type PersonView = ReturnType<typeof toPerson>;
