import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { isUuid } from '../common/uuid.js';
import { tooMany } from '../gyms/gym-errors.js';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { adultsOnly, personNotFound } from '../social/social-errors.js';
import { adultBornBy, friendOf, reachable } from '../social/visibility.js';
import { cannotMessage, chatNotFound, messageNotFound, photoGone, videoHomiesOnly } from './chats-errors.js';
import { MAX_MESSAGES_PER_HOUR, OPENED_PHOTO_KEEP_MS, PAGE_SIZE, PHOTO_LIFE_MS, PREVIEW_LENGTH } from './chats.constants.js';
import type { PageQuery, SendDto } from './chats.schemas.js';

const PERSON = { id: true, name: true, username: true, avatarUrl: true } as const;
type PersonRow = { id: string; name: string | null; username: string | null; avatarUrl: string | null };
const lite = (u: PersonRow) => ({ userId: u.id, name: u.name, username: u.username, avatarUrl: u.avatarUrl });
const pairOf = (a: string, b: string) => (a < b ? { userAId: a, userBId: b } : { userAId: b, userBId: a });
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'Someone';

type ChatRow = { id: string; kind: 'DIRECT' | 'HOMIES' | 'GYM'; userAId: string | null; userBId: string | null; ownerId: string | null; lastMessageAt: Date | null; createdAt: Date };
type MessageRow = {
  id: string; chatId: string; senderId: string | null; kind: 'TEXT' | 'PHOTO' | 'VIDEO' | 'SYSTEM'; body: string | null; photoUrl: string | null;
  photoWidth: number | null; photoHeight: number | null; viewOnce: boolean; expiresAt: Date | null; createdAt: Date;
  views: { userId: string }[];
};

// Messages between people (docs: CALFIT logic, Messages). A DIRECT chat is for friends (people who follow each
// other), homies and streak partners. Each circle has one HOMIES chat: its owner and the accepted homies, as they are
// now. Photos last 24 hours; in a DIRECT chat the other person opens a photo once. Messages are pushed, never put in
// the notification list. The app asks for new messages every few seconds while a chat is open.
@Injectable()
export class ChatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------- the list

  async list(me: string) {
    await this.ensureHomies(me);
    const owners = await this.circlesOf(me);
    const chats = await this.prisma.chat.findMany({
      where: {
        OR: [
          { kind: 'HOMIES', ownerId: { in: owners } },
          { kind: 'DIRECT', lastMessageAt: { not: null }, OR: [{ userAId: me }, { userBId: me }] },
        ],
      },
      orderBy: [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 100,
    });
    const items = [];
    for (const chat of chats) {
      const view = await this.summary(me, chat);
      if (view) items.push(view);
    }
    return { items, unread: items.filter((i) => i.unread > 0).length };
  }

  // How many chats have something new: for the dot on the messages button.
  async unread(me: string) {
    return { unread: (await this.list(me)).unread };
  }

  // The chat with one person, made the first time.
  async direct(me: string, userId: string) {
    if (!isUuid(userId) || userId === me) throw personNotFound();
    await this.adult(me);
    if (!(await this.canMessage(me, userId))) throw cannotMessage();
    let chat = await this.prisma.chat.findUnique({ where: { userAId_userBId: pairOf(me, userId) } });
    if (!chat) {
      try {
        chat = await this.prisma.chat.create({ data: { kind: 'DIRECT', ...pairOf(me, userId) } });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        chat = await this.prisma.chat.findUniqueOrThrow({ where: { userAId_userBId: pairOf(me, userId) } });
      }
    }
    return (await this.summary(me, chat))!;
  }

  async one(me: string, chatId: string) {
    const chat = await this.open(me, chatId);
    const view = await this.summary(me, chat);
    if (!view) throw chatNotFound();
    return view;
  }

  // ---------------------------------------------------------------- messages

  async messages(me: string, chatId: string, page: PageQuery) {
    const chat = await this.open(me, chatId);
    const after = page.after ? new Date(page.after) : null;
    const before = page.before ? new Date(page.before) : null;
    const include = { views: { select: { userId: true } } } as const;
    const rows: MessageRow[] = after
      ? await this.prisma.message.findMany({ where: { chatId: chat.id, createdAt: { gt: after } }, orderBy: { createdAt: 'asc' }, take: PAGE_SIZE, include })
      : (await this.prisma.message.findMany({ where: { chatId: chat.id, ...(before ? { createdAt: { lt: before } } : {}) }, orderBy: { createdAt: 'desc' }, take: PAGE_SIZE + 1, include })).reverse();
    const more = !after && rows.length > PAGE_SIZE;
    const shown = more ? rows.slice(1) : rows;
    const senders = await this.people([...new Set(shown.flatMap((m) => (m.senderId ? [m.senderId] : [])))]);
    return { items: shown.map((m) => this.message(me, m, senders)), hasMore: more };
  }

  async send(me: string, chatId: string, dto: SendDto) {
    const { name } = await this.adult(me);
    const chat = await this.open(me, chatId);
    const other = chat.kind === 'DIRECT' ? (chat.userAId === me ? chat.userBId! : chat.userAId!) : null;
    if (other && !(await this.canMessage(me, other))) throw cannotMessage();
    const recent = await this.prisma.message.count({ where: { senderId: me, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    if (recent >= MAX_MESSAGES_PER_HOUR) throw tooMany('TOO_MANY_MESSAGES', 'You sent many messages this hour. Take a short break.');
    if (dto.video && chat.kind !== 'HOMIES') throw videoHomiesOnly();
    const now = new Date();
    const row = await this.prisma.$transaction(async (tx) => {
      let photo: { url: string; publicId: string } | null = null;
      const expiresAt = new Date(now.getTime() + PHOTO_LIFE_MS);
      const media = dto.photo ?? dto.video;
      if (media) {
        photo = await this.media.claim(tx, me, dto.video ? 'CHAT_VIDEO' : 'CHAT', media);
        await this.media.expireAt(tx, photo.publicId, expiresAt);
      }
      const created = await tx.message.create({
        data: {
          chatId: chat.id,
          senderId: me,
          kind: dto.video ? 'VIDEO' : photo ? 'PHOTO' : 'TEXT',
          body: dto.text ?? null,
          ...(photo && media
            ? { photoUrl: photo.url, photoPublicId: photo.publicId, photoWidth: media.width, photoHeight: media.height, viewOnce: chat.kind === 'DIRECT', expiresAt }
            : {}),
          createdAt: now,
        },
        include: { views: { select: { userId: true } } },
      });
      await tx.chat.update({ where: { id: chat.id }, data: { lastMessageAt: now } });
      await tx.chatRead.upsert({ where: { chatId_userId: { chatId: chat.id, userId: me } }, create: { chatId: chat.id, userId: me, lastReadAt: now }, update: { lastReadAt: now } });
      return created;
    });
    const members = (await this.membersOf(chat)).filter((id) => id !== me);
    const avatar = await this.prisma.user.findUnique({ where: { id: me }, select: { avatarUrl: true } });
    const text = row.kind === 'VIDEO' ? 'Sent a video' : row.kind === 'PHOTO' ? (row.viewOnce ? 'Sent you a photo' : 'Sent a photo') : (row.body ?? '');
    const owner = chat.ownerId ? await this.prisma.user.findUnique({ where: { id: chat.ownerId }, select: { name: true } }) : null;
    this.notifications.push(members.map((userId) => ({
      userId,
      type: 'MESSAGE' as const,
      title: chat.kind === 'HOMIES' ? (chat.ownerId === userId ? 'Homies' : `${firstName(owner?.name ?? null)}'s circle`) : (name ?? 'A friend'),
      body: (chat.kind === 'HOMIES' ? `${firstName(name)}: ${text}` : text).slice(0, PREVIEW_LENGTH),
      image: avatar?.avatarUrl,
      data: { chatId: chat.id, kind: 'message', userId: me },
      tag: `chat-${chat.id}`,
    })));
    return this.message(me, row, await this.people([me]));
  }

  // Opens a photo. A one-time photo answers once; after that it is gone for the person who opened it.
  async view(me: string, chatId: string, messageId: string) {
    const chat = await this.open(me, chatId);
    const row = isUuid(messageId) ? await this.prisma.message.findFirst({ where: { id: messageId, chatId: chat.id, kind: { in: ['PHOTO', 'VIDEO'] } }, include: { views: { select: { userId: true } } } }) : null;
    if (!row) throw messageNotFound();
    if (!row.photoUrl || (row.expiresAt && row.expiresAt <= new Date())) throw photoGone();
    if (row.senderId === me) return { url: row.photoUrl };
    if (!row.viewOnce) {
      await this.prisma.messageView.upsert({ where: { messageId_userId: { messageId: row.id, userId: me } }, create: { messageId: row.id, userId: me }, update: {} });
      return { url: row.photoUrl };
    }
    // The view row is the gate: of two opens at once, only one creates it.
    const opened = await this.prisma.messageView.createMany({ data: [{ messageId: row.id, userId: me }], skipDuplicates: true });
    if (opened.count === 0) throw photoGone();
    const keepUntil = new Date(Date.now() + OPENED_PHOTO_KEEP_MS);
    await this.prisma.message.update({ where: { id: row.id }, data: { expiresAt: keepUntil } });
    if (row.photoPublicId) await this.media.expireAt(this.prisma, row.photoPublicId, keepUntil);
    return { url: row.photoUrl };
  }

  async read(me: string, chatId: string): Promise<void> {
    const chat = await this.open(me, chatId);
    const now = new Date();
    await this.prisma.chatRead.upsert({ where: { chatId_userId: { chatId: chat.id, userId: me } }, create: { chatId: chat.id, userId: me, lastReadAt: now }, update: { lastReadAt: now } });
  }

  // ---------------------------------------------------------------- for circles

  // "Aman joined", "You removed Neha": a line in the circle's chat. Never throws.
  async note(ownerId: string, body: string): Promise<void> {
    try {
      const chat = await this.homiesChat(ownerId);
      const now = new Date();
      await this.prisma.$transaction([
        this.prisma.message.create({ data: { chatId: chat.id, kind: 'SYSTEM', body: body.slice(0, 1000), createdAt: now } }),
        this.prisma.chat.update({ where: { id: chat.id }, data: { lastMessageAt: now } }),
      ]);
    } catch {
      /* a note is never worth failing the change it describes */
    }
  }

  // ---------------------------------------------------------------- internals

  private async adult(me: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: me, status: 'ACTIVE', profileCompletedAt: { not: null }, dateOfBirth: { lte: adultBornBy() } },
      select: { name: true },
    });
    if (!user) throw adultsOnly();
    return user;
  }

  // Friends, streak partners, or people in one circle (one in the other's, or both in the same).
  async canMessage(me: string, other: string): Promise<boolean> {
    if ((await this.prisma.user.count({ where: { ...reachable(me), id: other } })) === 0) return false;
    if ((await this.prisma.user.count({ where: { id: other, ...friendOf(me) } })) > 0) return true;
    if ((await this.prisma.buddyStreak.count({ where: { ...pairOf(me, other), status: 'ACTIVE' } })) > 0) return true;
    const mine = await this.circlesOf(me);
    if (mine.includes(other)) return true;
    return (await this.prisma.circleMember.count({ where: { ownerId: { in: mine }, memberId: other, status: 'ACCEPTED' } })) > 0;
  }

  // The owners of every circle I am in, mine included when it has a homie.
  private async circlesOf(me: string): Promise<string[]> {
    const rows = await this.prisma.circleMember.findMany({
      where: { status: 'ACCEPTED', OR: [{ memberId: me, owner: { status: 'ACTIVE' } }, { ownerId: me, member: { status: 'ACTIVE' } }] },
      select: { ownerId: true },
    });
    return [...new Set(rows.map((r) => r.ownerId))];
  }

  private async ensureHomies(me: string): Promise<void> {
    for (const owner of await this.circlesOf(me)) await this.homiesChat(owner);
  }

  private async homiesChat(ownerId: string): Promise<ChatRow> {
    const found = await this.prisma.chat.findUnique({ where: { ownerId } });
    if (found) return found;
    try {
      return await this.prisma.chat.create({ data: { kind: 'HOMIES', ownerId } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return this.prisma.chat.findUniqueOrThrow({ where: { ownerId } });
    }
  }

  private async membersOf(chat: ChatRow): Promise<string[]> {
    if (chat.kind === 'DIRECT') return [chat.userAId!, chat.userBId!];
    if (chat.kind === 'GYM') return []; // a gym's chat goes through the community routes
    const rows = await this.prisma.circleMember.findMany({ where: { ownerId: chat.ownerId!, status: 'ACCEPTED', member: { status: 'ACTIVE' } }, orderBy: { joinedAt: 'asc' }, select: { memberId: true } });
    return rows.length ? [chat.ownerId!, ...rows.map((r) => r.memberId)] : [];
  }

  // The chat when I am in it now.
  private async open(me: string, chatId: string): Promise<ChatRow> {
    const chat = isUuid(chatId) ? await this.prisma.chat.findUnique({ where: { id: chatId } }) : null;
    if (!chat || !(await this.membersOf(chat)).includes(me)) throw chatNotFound();
    if (chat.kind === 'DIRECT') {
      const other = chat.userAId === me ? chat.userBId! : chat.userAId!;
      if ((await this.prisma.user.count({ where: { ...reachable(me), id: other } })) === 0) throw chatNotFound(); // blocked or gone
    }
    return chat;
  }

  private async people(ids: string[]): Promise<Map<string, PersonRow>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: PERSON });
    return new Map(rows.map((r) => [r.id, r]));
  }

  private async summary(me: string, chat: ChatRow) {
    const members = await this.membersOf(chat);
    if (!members.includes(me)) return null;
    const others = members.filter((id) => id !== me);
    if (chat.kind === 'DIRECT' && (await this.prisma.user.count({ where: { ...reachable(me), id: others[0] } })) === 0) return null;
    const [people, last, read] = await Promise.all([
      this.people(chat.kind === 'DIRECT' ? others : members.slice(0, 4)),
      this.prisma.message.findFirst({ where: { chatId: chat.id }, orderBy: { createdAt: 'desc' }, include: { views: { select: { userId: true } } } }),
      this.prisma.chatRead.findUnique({ where: { chatId_userId: { chatId: chat.id, userId: me } } }),
    ]);
    const unread = await this.prisma.message.count({
      where: { chatId: chat.id, createdAt: { gt: read?.lastReadAt ?? new Date(0) }, OR: [{ senderId: { not: me } }, { senderId: null }] },
    });
    const owner = chat.ownerId ? (await this.people([chat.ownerId])).get(chat.ownerId) : undefined;
    const lastSender = last?.senderId ? (await this.people([last.senderId])).get(last.senderId) : undefined;
    return {
      chatId: chat.id,
      kind: chat.kind,
      // DIRECT: the other person. HOMIES: whose circle it is, and up to four faces.
      person: chat.kind === 'DIRECT' ? lite(people.get(others[0]!) ?? { id: others[0]!, name: null, username: null, avatarUrl: null }) : null,
      owner: owner ? lite(owner) : null,
      people: chat.kind === 'HOMIES' ? [...people.values()].map(lite) : [],
      size: members.length,
      last: last ? { text: this.preview(me, last, lastSender), at: last.createdAt.toISOString(), isMine: last.senderId === me } : null,
      unread: Math.min(unread, 99),
    };
  }

  private preview(me: string, m: MessageRow, sender?: PersonRow): string {
    const who = m.senderId === me ? 'You: ' : '';
    if (m.kind === 'SYSTEM') return m.body ?? '';
    if (m.kind === 'VIDEO') return m.senderId === me ? 'Video sent' : `New video${sender ? ` from ${firstName(sender.name)}` : ''}`;
    if (m.kind === 'PHOTO') {
      if (m.senderId === me) return m.viewOnce && m.views.length ? 'Photo opened' : 'Photo sent';
      return m.viewOnce && m.views.some((v) => v.userId === me) ? 'Photo' : `New photo${sender ? ` from ${firstName(sender.name)}` : ''}`;
    }
    return `${who}${m.body ?? ''}`.slice(0, PREVIEW_LENGTH);
  }

  private message(me: string, m: MessageRow, senders: Map<string, PersonRow>) {
    const mine = m.senderId === me;
    const sender = m.senderId ? senders.get(m.senderId) : undefined;
    let photo = null;
    if (m.kind === 'PHOTO' || m.kind === 'VIDEO') {
      const expired = !m.photoUrl || (m.expiresAt !== null && m.expiresAt <= new Date());
      const openedByMe = m.views.some((v) => v.userId === me);
      const openedByOthers = m.views.some((v) => v.userId !== me);
      // A one-time photo shows its link only to its sender; the other person asks for it once, with view.
      const gone = expired || (m.viewOnce && !mine && openedByMe);
      photo = {
        url: gone || (m.viewOnce && !mine) ? null : m.photoUrl,
        width: m.photoWidth ?? 1,
        height: m.photoHeight ?? 1,
        viewOnce: m.viewOnce,
        expiresAt: m.expiresAt?.toISOString() ?? null,
        gone,
        opened: mine ? openedByOthers : openedByMe,
      };
    }
    return {
      messageId: m.id,
      kind: m.kind,
      sender: sender ? lite(sender) : null,
      isMine: mine,
      body: m.body,
      photo,
      createdAt: m.createdAt.toISOString(),
    };
  }
}
