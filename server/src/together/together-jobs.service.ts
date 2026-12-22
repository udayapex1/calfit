import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { istDayStart } from '../common/ist-boundaries.js';
import { istDateString, toDateOnly } from '../common/profile/age.js';
import type { Env } from '../config/env.schema.js';
import { acquireLease, releaseLease } from '../fee-reminders/reminder-lease.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { NotificationInput } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BuddiesService } from './buddies.service.js';
import { viewBuddy } from './buddy-rules.js';
import { ChallengesService } from './challenges.service.js';
import {
  BUDDY_EMAIL_MIN_DAYS,
  BUDDY_REMINDER_CRON,
  BUDDY_REMINDER_LEASE,
  BUDDY_REMINDER_MIN_DAYS,
  CHALLENGE_JOB_CRON,
} from './together.constants.js';

const LEASE_TTL_MS = 10 * 60_000;
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'your friend';

// "Your streak with Aman ends tonight" at 7 pm, and the results of challenges that ended. Behind
// STREAK_REMINDERS_JOB_ENABLED like the streak reminder, and the job lease keeps two app instances from both sending.
@Injectable()
export class TogetherJobsService {
  private readonly logger = new Logger(TogetherJobsService.name);
  private readonly holder = randomUUID();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly notifications: NotificationsService,
    private readonly buddies: BuddiesService,
    private readonly challenges: ChallengesService,
  ) {}

  private get enabled(): boolean {
    return this.config.get('STREAK_REMINDERS_JOB_ENABLED', { infer: true }) === true;
  }

  @Cron(BUDDY_REMINDER_CRON, { name: 'buddy-reminder', timeZone: 'Asia/Kolkata', waitForCompletion: true })
  async onEvening(): Promise<void> {
    if (!this.enabled) return;
    try {
      this.logger.log(`Streak together reminders: ${await this.remind(new Date())}`);
    } catch (error) {
      this.logger.error(`Streak together reminders failed: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }

  @Cron(CHALLENGE_JOB_CRON, { name: 'challenge-results', waitForCompletion: true })
  async onHour(): Promise<void> {
    if (!this.enabled) return;
    try {
      const finished = await this.challenges.finishDue();
      if (finished > 0) this.logger.log(`Challenges ended: ${finished}`);
    } catch (error) {
      this.logger.error(`Challenge results failed: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }

  // Tells each person who has not checked in today about each streak together that ends tonight. Once a day.
  async remind(now: Date): Promise<number> {
    const lease = await acquireLease(this.prisma, BUDDY_REMINDER_LEASE, this.holder, LEASE_TTL_MS);
    if (!lease) return 0;
    try {
      const today = istDateString(now);
      const pairs = await this.prisma.buddyStreak.findMany({
        where: { status: 'ACTIVE', current: { gte: BUDDY_REMINDER_MIN_DAYS }, userA: { status: 'ACTIVE' }, userB: { status: 'ACTIVE' } },
        include: { userA: { select: { id: true, name: true } }, userB: { select: { id: true, name: true } } },
        take: 5000,
      });
      const items: NotificationInput[] = [];
      for (const pair of pairs) {
        const state = { current: pair.current, longest: pair.longest, start: null, last: pair.lastDate ? toDateOnly(pair.lastDate) : null };
        const view = viewBuddy(state, today, await this.buddies.excusedFor(pair, today));
        if (view.status !== 'ALIVE' || !view.endsToday) continue;
        const done = await this.buddies.checkedIn([pair.userAId, pair.userBId], today);
        for (const [me, other] of [[pair.userA, pair.userB], [pair.userB, pair.userA]] as const) {
          if (done.has(me.id)) continue;
          const told = await this.prisma.notification.count({
            where: { userId: me.id, type: 'BUDDY_REMINDER', createdAt: { gte: istDayStart(today) }, data: { path: ['buddyId'], equals: pair.id } },
          });
          if (told > 0) continue;
          const name = firstName(other.name);
          const title = `Your ${view.current}-day streak with ${name} ends tonight`;
          const body = done.has(other.id) ? `${name} checked in. Your turn!` : 'Both of you need to check in today to keep it.';
          items.push({
            userId: me.id,
            type: 'BUDDY_REMINDER',
            title,
            body,
            data: { buddyId: pair.id, userId: other.id },
            ...(view.current >= BUDDY_EMAIL_MIN_DAYS
              ? { email: { look: 'friends' as const, from: 'Streak together', title, text: body, note: 'Travelling or unwell? Pause your streak in the app, under Your streak.' } }
              : {}),
          });
        }
      }
      await this.notifications.dispatch(items);
      return items.length;
    } finally {
      await releaseLease(this.prisma, lease);
    }
  }
}
