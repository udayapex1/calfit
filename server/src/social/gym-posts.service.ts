import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { GymAccessService } from '../gyms/gym-access.service.js';
import { conflict, tooMany } from '../gyms/gym-errors.js';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FeedService } from './feed.service.js';
import type { PostView } from './post-view.js';
import { MAX_GYM_POSTS_PER_DAY } from './social.constants.js';
import { postNotFound } from './social-errors.js';
import type { PageQuery, PostDto } from './social.schemas.js';

// Posts the owner writes as the gym (docs: CALFIT logic, Communities). Every active member sees them in the Home
// feed, whatever their own sharing settings. They do not buzz phones: a notice is for that.
@Injectable()
export class GymPostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
    private readonly media: MediaService,
    private readonly feed: FeedService,
  ) {}

  async list(me: string, gymId: string, query: PageQuery) {
    await this.access.requireOwner(me, gymId);
    return this.feed.page(me, { kind: 'GYM', gymId, status: 'ACTIVE', deletedAt: null }, query);
  }

  async create(me: string, gymId: string, dto: PostDto): Promise<PostView> {
    this.access.assertWritable(await this.access.requireOwner(me, gymId));
    if (dto.id && (await this.savedBefore(me, gymId, dto.id))) return this.feed.get(me, dto.id);
    const today = await this.prisma.post.count({ where: { gymId, kind: 'GYM', createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (today >= MAX_GYM_POSTS_PER_DAY) throw tooMany('TOO_MANY_POSTS', `A gym can post up to ${MAX_GYM_POSTS_PER_DAY} times a day.`);
    const { photo } = dto;
    let id: string;
    try {
      id = await this.prisma.$transaction(async (tx) => {
        const post = await tx.post.create({
          data: { ...(dto.id ? { id: dto.id } : {}), authorId: me, gymId, kind: 'GYM', caption: dto.caption || null },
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
      if (!dto.id || !isUniqueViolation(error) || !(await this.savedBefore(me, gymId, dto.id))) throw error;
      id = dto.id;
    }
    return this.feed.get(me, id);
  }

  // Any post of the gym, also one an earlier owner wrote. Taking something down works on a read-only gym too.
  async remove(me: string, gymId: string, postId: string): Promise<void> {
    await this.access.requireOwner(me, gymId);
    const gone = isUuid(postId)
      ? await this.prisma.$transaction(async (tx) => {
          const done = await tx.post.updateMany({ where: { id: postId, gymId, kind: 'GYM', deletedAt: null }, data: { deletedAt: new Date() } });
          if (done.count === 1) await this.media.releasePost(tx, postId);
          return done.count;
        })
      : 0;
    if (gone === 0) throw postNotFound();
    this.media.cleanSoon();
  }

  private async savedBefore(me: string, gymId: string, id: string): Promise<boolean> {
    const post = await this.prisma.post.findUnique({ where: { id }, select: { authorId: true, gymId: true, kind: true } });
    if (post && (post.authorId !== me || post.gymId !== gymId || post.kind !== 'GYM')) throw conflict('POST_ID_TAKEN', 'Please try again.');
    return post !== null;
  }
}
