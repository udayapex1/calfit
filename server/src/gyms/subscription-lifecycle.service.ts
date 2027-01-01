import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';

// Status transitions are persisted for operational visibility; effectiveSubscriptionStatus applies the same rules
// lazily, so scheduler delays cannot leave an expired gym writable.
//   TRIAL past trialEndsAt         -> READ_ONLY
//   ACTIVE past currentPeriodEnd   -> GRACE (it still works until graceEndsAt)
//   ACTIVE or GRACE past graceEndsAt -> READ_ONLY
@Injectable()
export class SubscriptionLifecycleService {
  private readonly logger = new Logger(SubscriptionLifecycleService.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron('0 */15 * * * *', { name: 'subscription-trial-expiry', timeZone: 'Asia/Kolkata', waitForCompletion: true })
  async onSchedule(): Promise<void> {
    const now = new Date();
    const trials = await this.expireTrials(now);
    const { grace, readOnly } = await this.expirePaidPeriods(now);
    if (trials > 0) this.logger.log(`Moved ${trials} expired trial gym(s) to READ_ONLY`);
    if (grace > 0) this.logger.log(`Moved ${grace} gym(s) whose paid period ended to GRACE`);
    if (readOnly > 0) this.logger.log(`Moved ${readOnly} gym(s) whose grace ended to READ_ONLY`);
  }

  async expireTrials(now: Date): Promise<number> {
    const result = await this.prisma.gymSubscription.updateMany({
      where: { status: 'TRIAL', trialEndsAt: { lte: now } },
      data: { status: 'READ_ONLY' },
    });
    return result.count;
  }

  async expirePaidPeriods(now: Date): Promise<{ grace: number; readOnly: number }> {
    // Read-only first, so a gym whose grace has also ended goes straight there.
    const readOnly = await this.prisma.gymSubscription.updateMany({
      where: { status: { in: ['ACTIVE', 'GRACE'] }, graceEndsAt: { lte: now } },
      data: { status: 'READ_ONLY' },
    });
    const grace = await this.prisma.gymSubscription.updateMany({
      where: { status: 'ACTIVE', currentPeriodEnd: { lte: now } },
      data: { status: 'GRACE' },
    });
    return { grace: grace.count, readOnly: readOnly.count };
  }
}
