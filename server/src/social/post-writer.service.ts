import { Injectable, Logger } from '@nestjs/common';
import { addDays } from '../common/date-only.js';
import { istDateString } from '../common/profile/age.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { exerciseName } from '../workouts/workouts.constants.js';
import { FRIEND_POST_HOURS, RECORD_POST_MAX_DAYS_BACK } from './social.constants.js';
import { friendOf, reachable } from './visibility.js';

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

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async records(userId: string, workoutId: string, records: readonly NewRecord[]): Promise<void> {
    const oldest = addDays(istDateString(), -RECORD_POST_MAX_DAYS_BACK);
    const news = records.filter((r) => r.performedOn >= oldest);
    if (news.length === 0) return;
    await this.quietly(async () => {
      if (!(await this.sharing(userId)).shareAchievements) return;
      const posted = news.map((r): PostedRecord => ({ liftId: r.liftId, previousKg: r.previous?.weightKg ?? null }));
      const [post] = await this.prisma.post.createManyAndReturn({
        data: [{ authorId: userId, kind: 'RECORD', workoutId, records: posted.map((r) => ({ ...r })) }],
        skipDuplicates: true,
        select: { id: true },
      });
      if (!post) return;
      const lifts = await this.prisma.lift.findMany({ where: { id: { in: posted.map((r) => r.liftId) } }, select: { exercise: true, weightKg: true, reps: true } });
      const what = lifts.map((l) => `${exerciseName(l.exercise)} ${Number(l.weightKg)} kg x ${l.reps}`).join(', ');
      await this.tellFriends(userId, post.id, lifts.length > 1 ? `set ${lifts.length} new records` : 'set a new record', what);
    });
  }

  // byGym: the gym marked the person present, so they are not looking at the app.
  async checkIn(userId: string, checkIn: { id: string; gymId: string }, badgeCodes: readonly string[], byGym = false): Promise<void> {
    await this.quietly(async () => {
      const badges = badgeCodes.length
        ? await this.prisma.badge.findMany({ where: { code: { in: [...badgeCodes] } }, orderBy: { streakThreshold: 'desc' }, select: { id: true, name: true } })
        : [];
      if (badges[0]) {
        await this.notifications.dispatch(
          [{ userId, type: 'BADGE_EARNED', title: `You earned the ${badges[0].name} badge`, body: 'Well done. Keep your streak going!', gymId: checkIn.gymId, data: { gymId: checkIn.gymId } }],
          { push: byGym },
        );
      }
      const on = await this.sharing(userId);
      if (on.shareCheckIns) {
        await this.prisma.post.createMany({
          data: [{ authorId: userId, kind: 'CHECK_IN', checkInId: checkIn.id, gymId: checkIn.gymId }],
          skipDuplicates: true,
        });
      }
      if (on.shareAchievements && badges[0]) {
        const [post] = await this.prisma.post.createManyAndReturn({
          // Several at once (a new, lower badge was added later): only the highest is news.
          data: [{ authorId: userId, kind: 'BADGE' as const, badgeId: badges[0].id }],
          skipDuplicates: true,
          select: { id: true },
        });
        if (post) await this.tellFriends(userId, post.id, `earned the ${badges[0].name} badge`, 'Say well done.');
      }
    });
  }

  // Friends follow each other, so this stays among people who chose it. Once a day for each friend.
  private async tellFriends(me: string, postId: string, did: string, body: string): Promise<void> {
    const since = new Date(Date.now() - FRIEND_POST_HOURS * 3_600_000);
    const [author, friends] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: me }, select: { name: true, avatarUrl: true } }),
      this.prisma.user.findMany({
        where: {
          AND: [reachable(me), friendOf(me)],
          notifications: { none: { type: 'FRIEND_POST', createdAt: { gte: since }, data: { path: ['userId'], equals: me } } },
        },
        select: { id: true },
      }),
    ]);
    const title = `${author.name ?? 'A friend'} ${did}`;
    await this.notifications.dispatch(friends.map(({ id }) => ({ userId: id, type: 'FRIEND_POST' as const, title, body, image: author.avatarUrl, data: { postId, userId: me } })));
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
