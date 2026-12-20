import { Injectable, Logger } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { istDateString } from '../common/profile/age.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RECORD_POST_MAX_DAYS_BACK } from './social.constants.js';

// What is kept of each record: the lift, read again for every viewer, and the record it beat.
export interface PostedRecord {
  liftId: string;
  previousKg: number | null;
}

interface NewRecord {
  liftId: string;
  performedOn: string;
  previous: { weightKg: number } | null;
}

// Makes the automatic posts. Call it after the workout or check-in has committed: nothing here throws, and a
// missing post never fails the thing it is about.
@Injectable()
export class PostWriterService {
  private readonly logger = new Logger(PostWriterService.name);

  constructor(private readonly prisma: PrismaService) {}

  async records(userId: string, workoutId: string, records: readonly NewRecord[]): Promise<void> {
    const oldest = addDays(istDateString(), -RECORD_POST_MAX_DAYS_BACK);
    const news = records.filter((r) => r.performedOn >= oldest);
    if (news.length === 0) return;
    await this.quietly(async () => {
      if (!(await this.sharing(userId)).shareAchievements) return;
      const posted = news.map((r): PostedRecord => ({ liftId: r.liftId, previousKg: r.previous?.weightKg ?? null }));
      await this.prisma.post.createMany({
        data: [{ authorId: userId, kind: 'RECORD', workoutId, records: posted.map((r) => ({ ...r })) }],
        skipDuplicates: true,
      });
    });
  }

  async checkIn(userId: string, checkIn: { id: string; gymId: string }, badgeCodes: readonly string[]): Promise<void> {
    await this.quietly(async () => {
      const on = await this.sharing(userId);
      if (on.shareCheckIns) {
        await this.prisma.post.createMany({
          data: [{ authorId: userId, kind: 'CHECK_IN', checkInId: checkIn.id, gymId: checkIn.gymId }],
          skipDuplicates: true,
        });
      }
      if (on.shareAchievements && badgeCodes.length > 0) {
        const badges = await this.prisma.badge.findMany({ where: { code: { in: [...badgeCodes] } }, select: { id: true } });
        await this.prisma.post.createMany({
          data: badges.map((b) => ({ authorId: userId, kind: 'BADGE' as const, badgeId: b.id })),
          skipDuplicates: true,
        });
      }
    });
  }

  private sharing(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { shareAchievements: true, shareCheckIns: true },
    });
  }

  private async quietly(write: () => Promise<void>): Promise<void> {
    try {
      await write();
    } catch (error) {
      this.logger.warn(`A feed post was not made: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }
}
