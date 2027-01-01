import { describe, expect, it, vi } from 'vitest';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service.js';

describe('SubscriptionLifecycleService', () => {
  it('only transitions elapsed TRIAL subscriptions and returns the affected row count', async () => {
    const updateMany = vi.fn(async () => ({ count: 2 }));
    const service = new SubscriptionLifecycleService({ gymSubscription: { updateMany } } as never);
    const now = new Date('2026-12-12T12:00:00.000Z');
    await expect(service.expireTrials(now)).resolves.toBe(2);
    expect(updateMany).toHaveBeenCalledWith({
      where: { status: 'TRIAL', trialEndsAt: { lte: now } },
      data: { status: 'READ_ONLY' },
    });
  });

  it('moves ended paid periods to GRACE, and ended graces to READ_ONLY first', async () => {
    const calls: unknown[] = [];
    const updateMany = vi.fn(async (args: unknown) => { calls.push(args); return { count: 1 }; });
    const service = new SubscriptionLifecycleService({ gymSubscription: { updateMany } } as never);
    const now = new Date('2026-12-12T12:00:00.000Z');
    await expect(service.expirePaidPeriods(now)).resolves.toEqual({ grace: 1, readOnly: 1 });
    expect(calls).toEqual([
      { where: { status: { in: ['ACTIVE', 'GRACE'] }, graceEndsAt: { lte: now } }, data: { status: 'READ_ONLY' } },
      { where: { status: 'ACTIVE', currentPeriodEnd: { lte: now } }, data: { status: 'GRACE' } },
    ]);
  });
});
