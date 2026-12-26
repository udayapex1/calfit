import { Injectable } from '@nestjs/common';
import { ChatsService } from '../chats/chats.service.js';
import { isUuid } from '../common/uuid.js';
import { tooMany } from '../gyms/gym-errors.js';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly, personNotFound } from '../social/social-errors.js';
import { adultBornBy, followedBy, reachable } from '../social/visibility.js';
import { storyNotFound } from './stories-errors.js';
import { MAX_STORIES_PER_DAY, STORY_LIFE_MS } from './stories.constants.js';
import type { StoryDto } from './stories.schemas.js';

const PERSON = { id: true, name: true, username: true, avatarUrl: true } as const;
type PersonRow = { id: string; name: string | null; username: string | null; avatarUrl: string | null };
const lite = (u: PersonRow) => ({ userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl });
type StoryRow = {
  id: string; userId: string; kind: 'PHOTO' | 'VIDEO'; url: string; width: number; height: number; caption: string | null; createdAt: Date; expiresAt: Date;
  views: { userId: string }[]; _count?: { views: number };
};

// Stories (docs: CALFIT logic, Stories): a photo or a video of up to 15 seconds, for 24 hours. The people who follow
// its author see it, and so do the people in a circle with its author. Adults only, and never across a block.
@Injectable()
export class StoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly chats: ChatsService,
  ) {}

  async add(me: string, dto: StoryDto) {
    await this.adult(me);
    const recent = await this.prisma.story.count({ where: { userId: me, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (recent >= MAX_STORIES_PER_DAY) throw tooMany('TOO_MANY_STORIES', 'You added many stories today. Try again tomorrow.');
    const upload = (dto.photo ?? dto.video)!;
    const expiresAt = new Date(Date.now() + STORY_LIFE_MS);
    const row = await this.prisma.$transaction(async (tx) => {
      const taken = await this.media.claim(tx, me, dto.video ? 'STORY_VIDEO' : 'STORY', upload);
      await this.media.expireAt(tx, taken.publicId, expiresAt);
      return tx.story.create({
        data: { userId: me, kind: dto.video ? 'VIDEO' : 'PHOTO', url: taken.url, publicId: taken.publicId, width: upload.width, height: upload.height, caption: dto.caption ?? null, expiresAt },
        include: { views: { where: { userId: me }, select: { userId: true } }, _count: { select: { views: true } } },
      });
    });
    return this.view(me, row);
  }

  // The rings at the top of Home: mine first, then people with stories I have not seen, newest first.
  async rings(me: string) {
    const mates = await this.circleMates(me);
    const rows = await this.prisma.story.findMany({
      where: { expiresAt: { gt: new Date() }, OR: [{ userId: me }, { user: { ...reachable(me), OR: [followedBy(me), { id: { in: mates } }] } }] },
      orderBy: { createdAt: 'asc' },
      select: { userId: true, createdAt: true, views: { where: { userId: me }, select: { userId: true } } },
    });
    const by = new Map<string, { count: number; unseen: number; latestAt: Date }>();
    for (const r of rows) {
      const ring = by.get(r.userId) ?? { count: 0, unseen: 0, latestAt: r.createdAt };
      ring.count += 1;
      if (r.userId !== me && r.views.length === 0) ring.unseen += 1;
      ring.latestAt = r.createdAt;
      by.set(r.userId, ring);
    }
    const people = new Map((await this.prisma.user.findMany({ where: { id: { in: [...by.keys()] } }, select: PERSON })).map((p) => [p.id, p]));
    const items = [...by.entries()].flatMap(([userId, ring]) => {
      const person = people.get(userId);
      return person ? [{ person: lite(person), isMe: userId === me, count: ring.count, unseen: ring.unseen > 0, latestAt: ring.latestAt.toISOString() }] : [];
    });
    items.sort((a, b) => Number(b.isMe) - Number(a.isMe) || Number(b.unseen) - Number(a.unseen) || b.latestAt.localeCompare(a.latestAt));
    return { items };
  }

  // One person's live stories, oldest first.
  async of(me: string, userId: string) {
    if (!isUuid(userId)) throw personNotFound();
    if (userId !== me && !(await this.canSee(me, userId))) throw personNotFound();
    const person = await this.prisma.user.findUnique({ where: { id: userId }, select: PERSON });
    if (!person) throw personNotFound();
    const rows = await this.prisma.story.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'asc' },
      include: { views: { where: { userId: me }, select: { userId: true } }, ...(userId === me ? { _count: { select: { views: true } } } : {}) },
    });
    return { person: lite(person), items: rows.map((r) => this.view(me, r)) };
  }

  async seen(me: string, storyId: string) {
    const story = await this.visible(me, storyId);
    if (story.userId === me) return;
    await this.prisma.storyView.createMany({ data: [{ storyId: story.id, userId: me }], skipDuplicates: true });
  }

  async remove(me: string, storyId: string) {
    const story = isUuid(storyId) ? await this.prisma.story.findFirst({ where: { id: storyId, userId: me } }) : null;
    if (!story) throw storyNotFound();
    await this.prisma.$transaction(async (tx) => {
      await this.media.release(tx, [story.publicId]);
      await tx.story.delete({ where: { id: story.id } });
    });
    this.media.cleanSoon();
  }

  // Who watched my story, newest first. Only people I can still see are listed.
  async viewers(me: string, storyId: string) {
    const story = isUuid(storyId) ? await this.prisma.story.findFirst({ where: { id: storyId, userId: me } }) : null;
    if (!story) throw storyNotFound();
    const views = await this.prisma.storyView.findMany({ where: { storyId: story.id }, orderBy: { viewedAt: 'desc' }, take: 200 });
    const people = new Map((await this.prisma.user.findMany({ where: { id: { in: views.map((v) => v.userId) }, ...reachable(me) }, select: PERSON })).map((p) => [p.id, p]));
    return { items: views.flatMap((v) => { const p = people.get(v.userId); return p ? [{ person: lite(p), viewedAt: v.viewedAt.toISOString() }] : []; }) };
  }

  // A reply goes to the author as a message, in the chat between the two.
  async reply(me: string, storyId: string, text: string) {
    const story = await this.visible(me, storyId);
    if (story.userId === me) throw storyNotFound();
    const chat = await this.chats.direct(me, story.userId);
    await this.chats.send(me, chat.chatId, { text: `Replied to your story: ${text}` });
    return { chatId: chat.chatId };
  }

  // ---------------------------------------------------------------- helpers

  private async visible(me: string, storyId: string) {
    const story = isUuid(storyId) ? await this.prisma.story.findFirst({ where: { id: storyId, expiresAt: { gt: new Date() } } }) : null;
    if (!story || (story.userId !== me && !(await this.canSee(me, story.userId)))) throw storyNotFound();
    return story;
  }

  private async canSee(me: string, author: string): Promise<boolean> {
    await this.adult(me);
    const mates = await this.circleMates(me);
    return (await this.prisma.user.count({ where: { id: author, ...reachable(me), OR: [followedBy(me), { id: { in: mates } }] } })) > 0;
  }

  // Everyone in a circle with me: the owners of circles I am in, their homies, and my own homies.
  private async circleMates(me: string): Promise<string[]> {
    const mine = await this.prisma.circleMember.findMany({ where: { memberId: me, status: 'ACCEPTED' }, select: { ownerId: true } });
    const owners = [me, ...mine.map((r) => r.ownerId)];
    // Every row is a circle I am in (or my own), so all its people are mates.
    const rows = await this.prisma.circleMember.findMany({ where: { ownerId: { in: owners }, status: 'ACCEPTED' }, select: { memberId: true } });
    const ids = new Set([...owners, ...rows.map((r) => r.memberId)]);
    ids.delete(me);
    return [...ids];
  }

  private async adult(me: string) {
    const ok = await this.prisma.user.count({ where: { id: me, status: 'ACTIVE', profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } } });
    if (!ok) throw adultsOnly();
  }

  private view(me: string, r: StoryRow) {
    const mine = r.userId === me;
    return {
      storyId: r.id,
      kind: r.kind,
      url: r.url,
      width: r.width,
      height: r.height,
      caption: r.caption,
      isMine: mine,
      seen: mine || r.views.length > 0,
      viewCount: mine ? (r._count?.views ?? 0) : null,
      createdAt: r.createdAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
    };
  }
}
