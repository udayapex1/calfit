import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { issuesToException } from '../common/validation/validation-pipe.js';
import type { Prisma } from '../generated/prisma/client.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FeedService } from './feed.service.js';
import { PeopleService } from './people.service.js';
import type { PostView } from './post-view.js';
import { COMMENT_PUSH_MINUTES, MAX_COMMENTS_PER_DAY, MAX_POSTS_PER_DAY } from './social.constants.js';
import { commentNotFound, postNotFound } from './social-errors.js';
import type { CommentDto, PageQuery, PostDto, ReportDto } from './social.schemas.js';
import { visibleComments, visiblePosts } from './visibility.js';

const COMMENT = {
  id: true,
  body: true,
  createdAt: true,
  author: { select: { id: true, name: true, username: true, avatarUrl: true } },
  post: { select: { authorId: true } },
} satisfies Prisma.CommentSelect;

const toComment = (me: string, c: Prisma.CommentGetPayload<{ select: typeof COMMENT }>) => ({
  commentId: c.id,
  body: c.body,
  createdAt: c.createdAt,
  author: { userId: c.author.id, name: c.author.name, username: c.author.username, avatarUrl: c.author.avatarUrl },
  isMine: c.author.id === me,
  canDelete: c.author.id === me || c.post.authorId === me, // the author of a post decides what stands under it
});

const dayAgo = () => new Date(Date.now() - 86_400_000);

// What people write themselves: posts with or without a photo, and comments.
@Injectable()
export class WritingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: PeopleService,
    private readonly posts: FeedService,
    private readonly media: MediaService,
    private readonly notifications: NotificationsService,
  ) {}

  async post(me: string, dto: PostDto): Promise<PostView> {
    await this.people.adult(me);
    if (dto.id && (await this.savedBefore(me, dto.id))) return this.posts.get(me, dto.id);
    if ((await this.prisma.post.count({ where: { authorId: me, kind: 'POST', createdAt: { gte: dayAgo() } } })) >= MAX_POSTS_PER_DAY) {
      throw tooMany('TOO_MANY_POSTS', `You can post up to ${MAX_POSTS_PER_DAY} times a day.`);
    }
    const { photo } = dto;
    let id: string;
    try {
      id = await this.prisma.$transaction(async (tx) => {
        const post = await tx.post.create({
          data: { ...(dto.id ? { id: dto.id } : {}), authorId: me, kind: 'POST', caption: dto.caption || null },
          select: { id: true },
        });
        if (photo) {
          const claimed = await this.media.claim(tx, me, 'POST', photo);
          await tx.postMedia.create({ data: { postId: post.id, ...claimed, width: photo.width, height: photo.height } });
        }
        return post.id;
      });
    } catch (error) {
      // The same request arrived twice at the same moment.
      if (!dto.id || !isUniqueViolation(error) || !(await this.savedBefore(me, dto.id))) throw error;
      id = dto.id;
    }
    return this.posts.get(me, id);
  }

  // Oldest first, as a conversation reads.
  async comments(me: string, postId: string, { limit, cursor }: PageQuery) {
    await this.visiblePost(me, postId);
    if (cursor && (await this.prisma.comment.count({ where: { id: cursor, postId } })) === 0) {
      throw issuesToException([{ message: 'Invalid cursor', path: ['cursor'] }]);
    }
    const rows = await this.prisma.comment.findMany({
      where: { postId, ...visibleComments(me) },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: COMMENT,
    });
    const page = rows.slice(0, limit);
    return { items: page.map((c) => toComment(me, c)), nextCursor: rows.length > limit ? page[page.length - 1]!.id : null };
  }

  async comment(me: string, postId: string, { body }: CommentDto) {
    const myself = await this.people.adult(me);
    const post = await this.visiblePost(me, postId);
    if ((await this.prisma.comment.count({ where: { authorId: me, createdAt: { gte: dayAgo() } } })) >= MAX_COMMENTS_PER_DAY) {
      throw tooMany('TOO_MANY_COMMENTS', 'You have written many comments today. Please try again tomorrow.');
    }
    const row = await this.prisma.comment.create({ data: { postId, authorId: me, body }, select: COMMENT });
    if (post.authorId !== me && post.kind !== 'GYM') {
      const since = new Date(Date.now() - COMMENT_PUSH_MINUTES * 60_000);
      const told = await this.prisma.notification.count({
        where: { userId: post.authorId, type: 'COMMENT', createdAt: { gte: since }, data: { path: ['postId'], equals: postId } },
      });
      await this.notifications.dispatch(
        [{ userId: post.authorId, type: 'COMMENT', title: `${myself.name ?? 'Someone'} commented on your post`, body, image: row.author.avatarUrl, data: { postId, userId: me, commentId: row.id } }],
        { push: told === 0 },
      );
    }
    return toComment(me, row);
  }

  async removeComment(me: string, commentId: string): Promise<void> {
    const gone = isUuid(commentId)
      ? await this.prisma.comment.updateMany({
          where: { id: commentId, deletedAt: null, OR: [{ authorId: me }, { post: { authorId: me } }] },
          data: { deletedAt: new Date() },
        })
      : { count: 0 };
    if (gone.count === 0) throw commentNotFound();
    // The notification repeats the words.
    await this.prisma.notification.deleteMany({ where: { type: 'COMMENT', data: { path: ['commentId'], equals: commentId } } });
  }

  async reportComment(me: string, commentId: string, dto: ReportDto) {
    const comment = isUuid(commentId)
      ? await this.prisma.comment.findFirst({
          where: { AND: [visibleComments(me), { id: commentId, authorId: { not: me }, post: visiblePosts(me) }] },
          select: { id: true },
        })
      : null;
    if (!comment) throw commentNotFound();
    return this.people.report(me, 'COMMENT', commentId, dto);
  }

  private async visiblePost(me: string, postId: string): Promise<{ authorId: string; kind: string }> {
    const post = isUuid(postId)
      ? await this.prisma.post.findFirst({ where: { AND: [visiblePosts(me), { id: postId }] }, select: { authorId: true, kind: true } })
      : null;
    if (!post) throw postNotFound();
    return post;
  }

  private async savedBefore(me: string, id: string): Promise<boolean> {
    const post = await this.prisma.post.findUnique({ where: { id }, select: { authorId: true } });
    if (post && post.authorId !== me) throw conflict('POST_ID_TAKEN', 'Please try again.');
    return post !== null;
  }
}
