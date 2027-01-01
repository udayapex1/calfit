import { Injectable, NotFoundException } from '@nestjs/common';
import { isUuid } from '../common/uuid.js';
import { conflict } from '../gyms/gym-errors.js';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListReportsQuery, ResolveReportDto, UserStatusDto } from './admin.schemas.js';

const reportNotFound = () => new NotFoundException({ code: 'REPORT_NOT_FOUND', message: 'Report not found.' });
const userNotFound = () => new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
const PERSON = { id: true, name: true, username: true, bio: true, status: true } as const;

// What people reported in the app, and what CALFIT does about it.
@Injectable()
export class AdminReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  // Oldest first: the longest waiting is next. Phone numbers are not part of this.
  async list({ status, limit, cursor }: ListReportsQuery) {
    const found = await this.prisma.report.findMany({
      where: { status },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { reporter: { select: { id: true, name: true, username: true } } },
    });
    const rows = found.slice(0, limit);
    const ids = (type: string) => rows.filter((r) => r.targetType === type).map((r) => r.targetId);
    const [users, posts, comments] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: ids('USER') } }, select: PERSON }),
      this.prisma.post.findMany({
        where: { id: { in: ids('POST') } },
        select: { id: true, kind: true, caption: true, status: true, deletedAt: true, createdAt: true, media: { select: { url: true } }, author: { select: PERSON } },
      }),
      this.prisma.comment.findMany({
        where: { id: { in: ids('COMMENT') } },
        select: { id: true, postId: true, body: true, status: true, deletedAt: true, createdAt: true, author: { select: PERSON } },
      }),
    ]);
    const targets = new Map<string, unknown>([...users, ...posts, ...comments].map((t) => [t.id, t] as const));
    return {
      items: rows.map(({ reporter, reporterId: _reporterId, ...r }) => ({ ...r, reporter, target: targets.get(r.targetId) ?? null })),
      nextCursor: found.length > limit ? rows[rows.length - 1]!.id : null,
    };
  }

  // Answers every open report about the same thing at once.
  async resolve(reportId: string, { action, note }: ResolveReportDto, ip: string | undefined, actorId: string | null = null) {
    const report = isUuid(reportId) ? await this.prisma.report.findUnique({ where: { id: reportId } }) : null;
    if (!report) throw reportNotFound();
    const { targetType, targetId } = report;
    if ((action === 'REMOVE_POST' && targetType !== 'POST') || (action === 'REMOVE_COMMENT' && targetType !== 'COMMENT')) {
      throw conflict('REPORT_ACTION_DOES_NOT_FIT', `This report is about a ${targetType.toLowerCase()}.`);
    }

    const resolved = await this.prisma.$transaction(async (tx) => {
      const done = await tx.report.updateMany({
        where: { targetType, targetId, status: { in: ['OPEN', 'REVIEWING'] } },
        data: {
          status: action === 'DISMISS' ? 'DISMISSED' : 'ACTIONED',
          actionTaken: note ? `${action}: ${note}` : action,
          reviewedAt: new Date(),
          reviewedById: actorId,
        },
      });
      if (done.count === 0) throw conflict('REPORT_ALREADY_RESOLVED', 'This report has been answered already.');
      let userId: string | null = targetType === 'USER' ? targetId : null;
      if (targetType === 'POST') {
        const post = await tx.post.findUnique({ where: { id: targetId }, select: { authorId: true } });
        userId = post?.authorId ?? null;
        if (action !== 'DISMISS') {
          await tx.post.updateMany({ where: { id: targetId }, data: { status: 'REMOVED' } });
          await this.media.releasePost(tx, targetId);
        }
      }
      if (targetType === 'COMMENT') {
        const comment = await tx.comment.findUnique({ where: { id: targetId }, select: { authorId: true } });
        userId = comment?.authorId ?? null;
        if (action !== 'DISMISS') await tx.comment.updateMany({ where: { id: targetId }, data: { status: 'REMOVED' } });
      }
      if (action === 'SUSPEND_USER') {
        if (!userId) throw userNotFound();
        await tx.user.updateMany({ where: { id: userId, status: 'ACTIVE' }, data: { status: 'SUSPENDED' } });
      }
      await tx.auditLog.create({
        data: {
          actorId, // null for the shared admin key
          action: `report.${action.toLowerCase()}`,
          entityType: targetType.toLowerCase(),
          entityId: targetId,
          metadata: { reportId, reports: done.count, ...(note ? { note } : {}) },
          ip: ip ?? null,
        },
      });
      return done.count;
    });
    this.media.cleanSoon();
    return { action, resolved };
  }

  // The way back from a suspension. A suspended person cannot use the app, and nothing of theirs is deleted.
  async setUserStatus(userId: string, { status, reason }: UserStatusDto, ip: string | undefined, actorId: string | null = null) {
    if (actorId !== null && actorId === userId) throw conflict('CANNOT_CHANGE_SELF', 'You cannot suspend your own account.');
    const user = isUuid(userId) ? await this.prisma.user.findFirst({ where: { id: userId, status: { not: 'DELETED' } }, select: { id: true } }) : null;
    if (!user) throw userNotFound();
    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({ where: { id: userId, status: status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }, data: { status } });
      if (changed.count === 0) return;
      await tx.auditLog.create({
        data: {
          actorId,
          action: status === 'SUSPENDED' ? 'user.admin_suspended' : 'user.admin_reactivated',
          entityType: 'user',
          entityId: userId,
          metadata: { reason },
          ip: ip ?? null,
        },
      });
    });
    return { userId, status };
  }
}
