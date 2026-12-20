import { Injectable } from '@nestjs/common';
import { toDateOnly } from '../common/profile/age.js';
import { isUuid } from '../common/uuid.js';
import { issuesToException } from '../common/validation/validation-pipe.js';
import type { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { exerciseName } from '../workouts/workouts.constants.js';
import type { PostedRecord } from './post-writer.service.js';
import { noticeSince } from './people.service.js';
import { postNotFound } from './social-errors.js';
import type { FeedQuery, PageQuery } from './social.schemas.js';
import { followingFeed, gymFeed, visiblePosts } from './visibility.js';

const postSelect = (me: string) =>
  ({
    id: true,
    kind: true,
    createdAt: true,
    records: true,
    author: { select: { id: true, name: true, username: true, avatarUrl: true } },
    gym: { select: { name: true } },
    workout: { select: { lifts: { select: { id: true, exercise: true, weightKg: true, reps: true, performedOn: true, status: true } } } },
    badge: { select: { badge: { select: { code: true, name: true, streakThreshold: true } } } },
    likes: { where: { userId: me }, select: { userId: true } },
    _count: { select: { likes: { where: { user: { status: 'ACTIVE' } } } } },
  }) satisfies Prisma.PostSelect;

type PostRow = Prisma.PostGetPayload<{ select: ReturnType<typeof postSelect> }>;

function toPost(me: string, p: PostRow) {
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
    kind: p.kind as 'RECORD' | 'BADGE' | 'CHECK_IN',
    createdAt: p.createdAt,
    author: { userId: p.author.id, name: p.author.name, username: p.author.username, avatarUrl: p.author.avatarUrl },
    isMine: p.author.id === me,
    records,
    badge: badge ? { code: badge.code, name: badge.name, threshold: badge.streakThreshold } : null,
    gymName: p.gym?.name ?? null, // only a check-in names the gym, and only friends see those
    likesCount: p._count.likes,
    likedByMe: p.likes.length > 0,
  };
}
export type PostView = ReturnType<typeof toPost>;

@Injectable()
export class FeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  feed(me: string, query: FeedQuery) {
    return this.page(me, query.scope === 'gym' ? gymFeed(me) : followingFeed(me), query);
  }

  // The posts of one person that I may see. An unknown person simply has none.
  ofPerson(me: string, userId: string, query: PageQuery) {
    return this.page(me, { AND: [visiblePosts(me), { authorId: userId }] }, query);
  }

  async like(me: string, postId: string, on: boolean) {
    const post = isUuid(postId)
      ? await this.prisma.post.findFirst({ where: { AND: [visiblePosts(me), { id: postId }] }, select: { authorId: true } })
      : null;
    if (!post) throw postNotFound();
    if (on) {
      const added = await this.prisma.like.createMany({ data: [{ userId: me, postId }], skipDuplicates: true });
      if (added.count === 1 && post.authorId !== me) await this.tellAuthor(me, post.authorId, postId);
    } else {
      await this.prisma.like.deleteMany({ where: { userId: me, postId } });
    }
    const likesCount = await this.prisma.like.count({ where: { postId, user: { status: 'ACTIVE' } } });
    return { postId, likedByMe: on, likesCount };
  }

  async remove(me: string, postId: string): Promise<void> {
    const gone = isUuid(postId)
      ? await this.prisma.post.updateMany({ where: { id: postId, authorId: me, deletedAt: null }, data: { deletedAt: new Date() } })
      : { count: 0 };
    if (gone.count === 0) throw postNotFound();
  }

  private async page(me: string, where: Prisma.PostWhereInput, { limit, cursor }: PageQuery) {
    // By time, not by the position of the last post: that post may have left the feed since.
    const last = cursor ? await this.prisma.post.findUnique({ where: { id: cursor }, select: { id: true, createdAt: true } }) : null;
    if (cursor && !last) throw issuesToException([{ message: 'Invalid cursor', path: ['cursor'] }]);
    const after: Prisma.PostWhereInput = last
      ? { OR: [{ createdAt: { lt: last.createdAt } }, { createdAt: last.createdAt, id: { lt: last.id } }] }
      : {};
    const rows = await this.prisma.post.findMany({
      where: { AND: [where, after] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: postSelect(me),
    });
    const page = rows.slice(0, limit);
    return {
      // Nothing is left of a post when the gym declined every lift in it.
      items: page.map((p) => toPost(me, p)).filter((p) => p.kind !== 'RECORD' || p.records.length > 0),
      nextCursor: rows.length > limit ? page[page.length - 1]!.id : null,
    };
  }

  // In the app only: a like is not worth a push. Liking, unliking and liking again tells once.
  private async tellAuthor(me: string, authorId: string, postId: string): Promise<void> {
    const told = await this.prisma.notification.findFirst({
      where: {
        userId: authorId,
        type: 'LIKE',
        createdAt: { gte: noticeSince() },
        AND: [{ data: { path: ['postId'], equals: postId } }, { data: { path: ['userId'], equals: me } }],
      },
      select: { id: true },
    });
    if (told) return;
    const who = await this.prisma.user.findUnique({ where: { id: me }, select: { name: true } });
    await this.notifications.dispatch(
      [{ userId: authorId, type: 'LIKE', title: `${who?.name ?? 'Someone'} likes your post`, body: 'Tap to see your activity.', data: { postId, userId: me } }],
      { push: false },
    );
  }
}
