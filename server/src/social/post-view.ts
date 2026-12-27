import { toDateOnly } from '../common/profile/age.js';
import type { Prisma } from '../generated/prisma/client.js';
import { exerciseName } from '../workouts/workouts.constants.js';
import type { PostedRecord } from './post-writer.service.js';
import { visibleComments } from './visibility.js';

// How a post is read and shown, the same in every list.
export const postSelect = (me: string) =>
  ({
    id: true,
    kind: true,
    createdAt: true,
    caption: true,
    records: true,
    media: { select: { url: true, width: true, height: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
    author: { select: { id: true, name: true, username: true, avatarUrl: true } },
    gym: { select: { id: true, name: true, logoUrl: true, photos: { select: { url: true }, orderBy: { sortOrder: 'asc' }, take: 1 } } },
    workout: { select: { lifts: { select: { id: true, exercise: true, weightKg: true, reps: true, performedOn: true, status: true } } } },
    badge: { select: { badge: { select: { code: true, name: true, streakThreshold: true } } } },
    likes: { where: { userId: me }, select: { userId: true, level: true } },
    _count: { select: { likes: { where: { user: { status: 'ACTIVE' } } }, comments: { where: visibleComments(me) } } },
  }) satisfies Prisma.PostSelect;

type PostRow = Prisma.PostGetPayload<{ select: ReturnType<typeof postSelect> }>;

export function toPost(me: string, p: PostRow) {
  const lifts = new Map((p.workout?.lifts ?? []).map((l) => [l.id, l] as const));
  const records = ((p.records ?? []) as unknown as PostedRecord[]).flatMap(({ liftId, previousKg }) => {
    const lift = lifts.get(liftId);
    if (!lift || lift.status === 'REJECTED') return [];
    return [
      {
        exercise: lift.exercise,
        name: exerciseName(lift.exercise),
        weightKg: Number(lift.weightKg),
        reps: lift.reps,
        performedOn: toDateOnly(lift.performedOn),
        verified: lift.status === 'VERIFIED',
        previousKg,
      },
    ];
  });
  const badge = p.badge?.badge;
  return {
    postId: p.id,
    kind: p.kind,
    createdAt: p.createdAt,
    author: { userId: p.author.id, name: p.author.name, username: p.author.username, avatarUrl: p.author.avatarUrl },
    isMine: p.author.id === me,
    caption: p.caption,
    photo: p.media[0] ?? null,
    records,
    badge: badge ? { code: badge.code, name: badge.name, threshold: badge.streakThreshold } : null,
    gymName: p.gym?.name ?? null, // a check-in names the gym (only friends see those), and so does a gym's post
    // Posted by a gym: show the gym, not the owner who wrote it.
    byGym: p.kind === 'GYM' && p.gym ? { gymId: p.gym.id, name: p.gym.name, photoUrl: p.gym.logoUrl ?? p.gym.photos[0]?.url ?? null } : null,
    likesCount: p._count.likes,
    commentsCount: p._count.comments,
    likedByMe: p.likes.length > 0,
    myHype: p.likes[0]?.level ?? 0, // 0 to 3
  };
}
export type PostView = ReturnType<typeof toPost>;
