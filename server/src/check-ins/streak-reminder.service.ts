import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { addDays } from '../common/date-only.js';
import { istDayStart } from '../common/ist-boundaries.js';
import { fromDateOnly, istDateString, toDateOnly } from '../common/profile/age.js';
import type { Env } from '../config/env.schema.js';
import { LeaseLostError, acquireLease, leaseGuard, releaseLease, renewLease } from '../fee-reminders/reminder-lease.js';
import type { LeaseDb } from '../fee-reminders/reminder-lease.js';
import { NotificationsService, toNotificationRow } from '../notifications/notifications.service.js';
import type { NotificationInput } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  STREAK_REMINDER_BATCH,
  STREAK_REMINDER_FIRST_IST_HOUR,
  STREAK_REMINDER_LAST_IST_HOUR,
  STREAK_REMINDER_LEASE_NAME,
  STREAK_REMINDER_LEASE_TTL_MS,
  STREAK_REMINDER_MAX_DAYS_BACK,
  STREAK_REMINDER_MIN_DAYS,
  STREAK_REMINDERS_CRON,
  STREAK_EMAIL_MIN_DAYS,
} from './check-ins.constants.js';
import { StreakConfigService } from './streak-config.js';
import { EMPTY_STREAK, holidayRule, viewStreak } from './streak-engine.js';
import { either, pausedRule } from './streak-pause.js';
import type { RestDayConfig } from './streak-engine.js';

// "Your streak ends today", in the evening, in-app and as a push. Sent only when it is true: the streak is alive, the
// person has not checked in today, and without a check-in today it would be broken tomorrow. A free rest day or a
// holiday today means no message. At most one per person and IST day: today's STREAK_REMINDER rows are the record, and
// the job lease, checked inside every batch's transaction, keeps two app instances from both sending.

export type StreakReminderResult =
  | { status: 'DISABLED' | 'OUTSIDE_WINDOW' | 'LEASE_HELD' }
  | { status: 'DONE' | 'LEASE_LOST'; notified: number };

const IST_OFFSET_MS = 330 * 60_000;

@Injectable()
export class StreakReminderService {
  private readonly logger = new Logger(StreakReminderService.name);
  private readonly holder = randomUUID(); // this process

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly streakConfig: StreakConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron(STREAK_REMINDERS_CRON, { name: 'streak-reminder', timeZone: 'Asia/Kolkata', waitForCompletion: true })
  async onSchedule(): Promise<void> {
    try {
      const result = await this.tick(new Date());
      if (result.status !== 'DISABLED') this.logger.log(`Streak reminder tick: ${JSON.stringify(result)}`);
    } catch (error) {
      this.logger.error(`Streak reminder tick failed: ${error instanceof Error ? error.name : 'UnknownError'}`);
    }
  }

  async tick(now: Date): Promise<StreakReminderResult> {
    if (this.config.get('STREAK_REMINDERS_JOB_ENABLED', { infer: true }) !== true) return { status: 'DISABLED' };
    const hour = new Date(now.getTime() + IST_OFFSET_MS).getUTCHours();
    if (hour < STREAK_REMINDER_FIRST_IST_HOUR || hour > STREAK_REMINDER_LAST_IST_HOUR) return { status: 'OUTSIDE_WINDOW' };
    const lease = await acquireLease(this.prisma, STREAK_REMINDER_LEASE_NAME, this.holder, STREAK_REMINDER_LEASE_TTL_MS);
    if (!lease) return { status: 'LEASE_HELD' };

    const guard = leaseGuard(lease);
    let notified = 0;
    try {
      const rest = await this.streakConfig.restDay();
      let after: string | null = null;
      do {
        const batch = await this.notifyBatch(after, now, rest, guard);
        notified += batch.notified;
        after = batch.next;
        if (!(await renewLease(this.prisma, lease, STREAK_REMINDER_LEASE_TTL_MS))) throw new LeaseLostError();
      } while (after !== null);
      return { status: 'DONE', notified };
    } catch (error) {
      if (!(error instanceof LeaseLostError)) throw error;
      this.logger.warn('Streak reminder lease lost; the tick stopped');
      return { status: 'LEASE_LOST', notified };
    } finally {
      await releaseLease(this.prisma, lease);
    }
  }

  // One page of people, by user id. Stores the notifications, then pushes them once the rows are committed.
  private async notifyBatch(
    after: string | null,
    now: Date,
    rest: RestDayConfig,
    guard: (tx: LeaseDb) => Promise<void>,
  ): Promise<{ notified: number; next: string | null }> {
    const today = istDateString(now);
    const { items, next } = await this.prisma.$transaction(async (tx) => {
      await guard(tx);
      const streaks = await tx.streak.findMany({
        where: {
          ...(after ? { userId: { gt: after } } : {}),
          currentStreak: { gte: STREAK_REMINDER_MIN_DAYS },
          // Older than any run of holidays: such a streak is long broken.
          lastCheckInDate: { lt: fromDateOnly(today), gte: fromDateOnly(addDays(today, -STREAK_REMINDER_MAX_DAYS_BACK)) },
          user: {
            status: 'ACTIVE',
            gymMemberships: { some: { role: 'MEMBER', status: 'ACTIVE', gym: { status: 'ACTIVE' } } },
            notifications: { none: { type: 'STREAK_REMINDER', createdAt: { gte: istDayStart(today) } } },
          },
        },
        orderBy: { userId: 'asc' },
        take: STREAK_REMINDER_BATCH,
        select: {
          userId: true,
          currentStreak: true,
          lastCheckInDate: true,
          lastRestDayUsedOn: true,
          user: {
            select: {
              gymMemberships: {
                where: { role: 'MEMBER', status: 'ACTIVE' },
                select: { gymId: true, joinedAt: true, gym: { select: { status: true } } },
                orderBy: { createdAt: 'asc' },
              },
            },
          },
        },
      });
      const last = streaks.length === STREAK_REMINDER_BATCH ? streaks[streaks.length - 1]!.userId : null;
      if (streaks.length === 0) return { items: [] as NotificationInput[], next: last };

      const oldest = streaks.reduce((min, s) => (s.lastCheckInDate! < min ? s.lastCheckInDate! : min), streaks[0]!.lastCheckInDate!);
      const holidays = (
        await tx.gymHoliday.findMany({
          where: {
            gymId: { in: [...new Set(streaks.flatMap((s) => s.user.gymMemberships.map((m) => m.gymId)))] },
            date: { gt: oldest, lte: fromDateOnly(today) },
          },
          select: { gymId: true, date: true },
        })
      ).map((h) => ({ gymId: h.gymId, date: toDateOnly(h.date) }));
      const pauses = await tx.streakPause.findMany({
        where: { userId: { in: streaks.map((s) => s.userId) }, endDate: { gt: oldest } },
        select: { userId: true, startDate: true, endDate: true },
      });

      const chosen: NotificationInput[] = [];
      for (const row of streaks) {
        const memberships = row.user.gymMemberships;
        const excused = either(
          holidayRule(
            memberships.map((m) => ({ gymId: m.gymId, joinedOn: m.joinedAt ? istDateString(m.joinedAt) : null })),
            holidays,
          ),
          pausedRule(pauses.filter((p) => p.userId === row.userId).map((p) => ({ start: toDateOnly(p.startDate), end: toDateOnly(p.endDate) }))),
        );
        const state = {
          ...EMPTY_STREAK,
          current: row.currentStreak,
          lastCheckIn: toDateOnly(row.lastCheckInDate!),
          lastRest: row.lastRestDayUsedOn ? toDateOnly(row.lastRestDayUsedOn) : null,
        };
        const alive = viewStreak(state, today, excused, rest).status === 'ALIVE';
        const endsToday = alive && viewStreak(state, addDays(today, 1), excused, rest).status === 'BROKEN';
        if (!endsToday) continue;
        const { gymId } = memberships.find((m) => m.gym.status === 'ACTIVE')!;
        chosen.push({
          userId: row.userId,
          gymId,
          type: 'STREAK_REMINDER',
          title: `Your ${row.currentStreak}-day streak ends today`,
          body: 'Check in at your gym today to keep it going.',
          // Only for a streak worth an email: the free plan of the mail service sends about 100 a day.
          ...(row.currentStreak >= STREAK_EMAIL_MIN_DAYS
            ? {
                email: {
                  look: 'due' as const,
                  from: 'Your streak',
                  title: `Your ${row.currentStreak}-day streak ends tonight`,
                  text: 'Check in at your gym before midnight to keep it going.',
                  note: 'Travelling or unwell? Pause your streak in the app, under Your streak.',
                },
              }
            : {}),
          data: { gymId },
        });
      }
      if (chosen.length > 0) {
        await tx.notification.createMany({ data: chosen.map((item) => ({ ...toNotificationRow(item), createdAt: now })) });
      }
      return { items: chosen, next: last };
    });

    this.notifications.push(items);
    return { notified: items.length, next };
  }
}
