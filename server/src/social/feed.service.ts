import { Injectable } from '@nestjs/common';
import { isUuid } from '../common/uuid.js';
import { issuesToException } from '../common/validation/validation-pipe.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { postSelect, toPost } from './post-view.js';
import { noticeSince } from './people.service.js';
import { LIKE_PUSH_MINUTES } from './social.constants.js';
import { postNotFound } from './social-errors.js';
import type { FeedQuery, PageQuery } from './social.schemas.js';
import { followingFeed, gymFeed, visiblePosts } from './visibility.js';

@Injectable()
export class FeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly media: MediaService,
  ) {}

  feed(me: string, query: FeedQuery) {
    return this.page(me, query.scope === 'gym' ? gymFeed(me) : followingFeed(me), query);
  }

  // The posts of one person that I may see. An unknown person simply has none.
  ofPerson(me: string, userId: string, query: PageQuery) {
    return this.page(me, { AND: [visiblePosts(me), { authorId: userId, kind: { not: 'GYM' } }] }, query);
  }

  // One post, for a tapped notification.
  async get(me: string, postId: string) {
    const row = isUuid(postId)
      ? await this.prisma.post.findFirst({ where: { AND: [visiblePosts(me), { id: postId }] }, select: postSelect(me) })
      : null;
    const post = row && toPost(me, row);
    if (!post || (post.kind === 'RECORD' && post.records.length === 0)) throw postNotFound();
    return post;
  }

  // Hype: a like with a level from 1 to 3. Holding the button raises it; the author hears about the first one.
  async like(me: string, postId: string, on: boolean, level = 1) {
    const post = isUuid(postId)
      ? await this.prisma.post.findFirst({ where: { AND: [visiblePosts(me), { id: postId }] }, select: { authorId: true, kind: true } })
      : null;
    if (!post) throw postNotFound();
    if (on) {
      const added = await this.prisma.like.createMany({ data: [{ userId: me, postId, level }], skipDuplicates: true });
      if (added.count === 0) await this.prisma.like.updateMany({ where: { userId: me, postId }, data: { level } });
      // A gym's post would buzz its owner for the whole gym; the dashboard shows the count.
      if (added.count === 1 && post.authorId !== me && post.kind !== 'GYM') await this.tellAuthor(me, post.authorId, postId);
    } else {
      await this.prisma.like.deleteMany({ where: { userId: me, postId } });
    }
    const likesCount = await this.prisma.like.count({ where: { postId, user: { status: 'ACTIVE' } } });
    return { postId, likedByMe: on, likesCount, myHype: on ? level : 0 };
  }

  // The photo goes with it.
  async remove(me: string, postId: string): Promise<void> {
    const gone = isUuid(postId)
      ? await this.prisma.$transaction(async (tx) => {
          const done = await tx.post.updateMany({ where: { id: postId, authorId: me, deletedAt: null }, data: { deletedAt: new Date() } });
          if (done.count === 1) await this.media.releasePost(tx, postId);
          return done.count;
        })
      : 0;
    if (gone === 0) throw postNotFound();
    this.media.cleanSoon();
  }

  async page(me: string, where: Prisma.PostWhereInput, { limit, cursor }: PageQuery) {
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

  // One line for all likes of a post, which grows until it is read: "Aman and 4 others like your post". It buzzes the
  // phone once in a while, not for every heart. Liking, unliking and liking again tells once.
  private async tellAuthor(me: string, authorId: string, postId: string): Promise<void> {
    const latest = await this.prisma.notification.findFirst({
      where: { userId: authorId, type: 'LIKE', createdAt: { gte: noticeSince() }, data: { path: ['postId'], equals: postId } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, readAt: true, data: true },
    });
    const before = (latest?.data ?? {}) as { userId?: string; pushedAt?: string };
    if (before.userId === me) return;
    const [who, likes] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: me }, select: { name: true, avatarUrl: true } }),
      this.prisma.like.count({ where: { postId, userId: { not: authorId }, user: { status: 'ACTIVE' } } }),
    ]);
    const now = new Date();
    const push = !before.pushedAt || now.getTime() - Date.parse(before.pushedAt) > LIKE_PUSH_MINUTES * 60_000;
    const others = likes - 1;
    const item = {
      userId: authorId,
      type: 'LIKE' as const,
      title: `${who?.name ?? 'Someone'}${others > 0 ? ` and ${others} other${others > 1 ? 's' : ''} like` : ' likes'} your post`,
      body: 'Tap to see it.',
      image: who?.avatarUrl,
      tag: `like-${postId}`,
      data: { postId, userId: me, pushedAt: push ? now.toISOString() : before.pushedAt! },
    };
    if (!latest || latest.readAt) return this.notifications.dispatch([item], { push });
    await this.prisma.notification.updateMany({ where: { id: latest.id }, data: { title: item.title, data: item.data, createdAt: now } });
    if (push) this.notifications.push([item]);
  }
}
