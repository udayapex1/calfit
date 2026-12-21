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
      select: { id: true, email: true, notifications: { where: news, orderBy: { createdAt: 'desc' }, select: { type: true, body: true } } },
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
      // The body is "Asha follows you now." or "Asha wants to follow you."
      const shown = notifications.slice(0, NAMES).map((n) => {
        const did = n.type === 'FOLLOW' ? 'follows you now' : 'wants to follow you';
        return { name: (n.body ?? '').replace(`${did}.`, '').trim() || 'Someone', did };
      });
      const count = notifications.length;
      const asks = notifications.filter((n) => n.type === 'FOLLOW_REQUEST').length;
      const what = asks === 0 ? 'new follower' : asks === count ? 'new follow request' : 'new followers and request';
      const more = count - shown.length;
      emails.push({
        userId: id,
        to: email!,
        subject: notifications.length === 1 ? (notifications[0]!.body ?? 'New on CALFIT') : `${notifications.length} new followers and requests on CALFIT`,
        letter: {
          look: 'friends',
          from: 'Your day on CALFIT',
          title: count === 1 ? `You have a ${what}` : `${count} ${what}s`,
          people: shown,
          ...(more > 0 ? { note: `And ${more} more.` } : {}),
        },
        switch: 'emailFriends',
      });
    }
    await this.emails.send(emails);
    return emails.length;
  }
}
