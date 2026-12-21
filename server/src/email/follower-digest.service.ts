import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from './email.service.js';
import type { Email } from './email.service.js';

const DAY_MS = 86_400_000;
const PEOPLE_PER_RUN = 200;
const NAMES = 10;

// One email a day at most about new followers and requests, and only about those not yet seen in the app. It runs
// several times an evening, so a server that was asleep at seven still sends it at eight.
@Injectable()
export class FollowerDigestService {
  private readonly logger = new Logger(FollowerDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: EmailService,
  ) {}

  @Cron('0 5,35 19-21 * * *', { name: 'follower-digest', timeZone: 'Asia/Kolkata', waitForCompletion: true })
  async onSchedule(): Promise<void> {
    try {
      await this.run(new Date());
    } catch (error) {
      this.logger.error(`The follower emails failed: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }

  async run(now: Date): Promise<number> {
    if (!this.emails.enabled) return 0;
    const news = {
      type: { in: ['FOLLOW' as const, 'FOLLOW_REQUEST' as const] },
      title: { not: 'Follow request accepted' },
      readAt: null,
      createdAt: { gte: new Date(now.getTime() - DAY_MS) },
    };
    const rested = new Date(now.getTime() - DAY_MS * 0.8); // the evening before, whatever the exact time
    const people = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        email: { not: null },
        notifications: { some: news },
        OR: [
          { notificationSettings: null },
          { notificationSettings: { emailFriends: true, OR: [{ followerEmailAt: null }, { followerEmailAt: { lt: rested } }] } },
        ],
      },
      orderBy: { id: 'asc' },
      take: PEOPLE_PER_RUN,
      select: { id: true, email: true, notifications: { where: news, orderBy: { createdAt: 'desc' }, select: { body: true } } },
    });
    const emails: Email[] = [];
    for (const { id, email, notifications } of people) {
      // Taken before sending, so two servers never send it twice.
      await this.prisma.notificationSettings.createMany({ data: [{ userId: id }], skipDuplicates: true });
      const mine = await this.prisma.notificationSettings.updateMany({
        where: { userId: id, OR: [{ followerEmailAt: null }, { followerEmailAt: { lt: rested } }] },
        data: { followerEmailAt: now },
      });
      if (mine.count === 0) continue;
      const lines = notifications.slice(0, NAMES).map((n) => n.body ?? '');
      const more = notifications.length - lines.length;
      emails.push({
        userId: id,
        to: email!,
        subject: notifications.length === 1 ? (notifications[0]!.body ?? 'New on CALFIT') : `${notifications.length} new followers and requests on CALFIT`,
        text: [...lines, ...(more > 0 ? [`And ${more} more.`] : [])].join('\n'),
        switch: 'emailFriends',
      });
    }
    await this.emails.send(emails);
    return emails.length;
  }
}
