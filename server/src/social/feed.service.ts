import { Injectable } from '@nestjs/common';
import { isUuid } from '../common/uuid.js';
import { issuesToException } from '../common/validation/validation-pipe.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { postSelect, toPost } from './post-view.js';
import { noticeSince } from './people.service.js';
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
    return this.page(me, { AND: [visiblePosts(me), { authorId: userId }] }, query);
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
      [{ userId: authorId, type: 'LIKE', title: `${who?.name ?? 'Someone'} likes your post`, body: 'Tap to see it.', data: { postId, userId: me } }],
      { push: false },
    );
  }
}
