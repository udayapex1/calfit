import { describe, expect, it, vi } from 'vitest';
import { AdminBillingService } from './admin-billing.service.js';
import { AdminService } from './admin.service.js';

const GYM = '11111111-1111-4111-8111-111111111111';
const at = (iso: string) => new Date(iso);

function setup(sub: Record<string, unknown>) {
  const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...sub, ...data }));
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'inv1', gstAmount: 0, ...data }));
  const audit = vi.fn(async () => ({}));
  const tx = { $queryRaw: async () => [], gymSubscription: { findUnique: async () => sub, update }, gymInvoice: { create }, auditLog: { create: audit } };
  const prisma = { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
  const service = new AdminBillingService(prisma as never, new AdminService(prisma as never));
  return { service, update, create, audit };
}

describe('AdminBillingService.recordPayment', () => {
  it('starts the paid period after a running trial, so no trial days are lost', async () => {
    vi.useFakeTimers({ now: at('2027-01-10T00:00:00.000Z') });
    const { service, update, create } = setup({ status: 'TRIAL', trialEndsAt: at('2027-02-18T00:00:00.000Z'), currentPeriodEnd: null, pricePerMonth: 499 });
    const r = await service.recordPayment(GYM, { months: 1, method: 'UPI', reference: 'UPI123' }, 'admin-1');
    expect(update.mock.calls[0]![0].data).toMatchObject({
      status: 'ACTIVE',
      currentPeriodStart: at('2027-02-18T00:00:00.000Z'),
      currentPeriodEnd: at('2027-03-18T00:00:00.000Z'),
      graceEndsAt: at('2027-03-25T00:00:00.000Z'),
    });
    expect(create.mock.calls[0]![0].data).toMatchObject({ amount: 499, status: 'PAID', method: 'UPI', reference: 'UPI123', recordedById: 'admin-1' });
    expect(r.subscription.status).toBe('ACTIVE');
    vi.useRealTimers();
  });

  it('extends from the end of a paid period still running, and charges the given amount', async () => {
    vi.useFakeTimers({ now: at('2027-03-10T00:00:00.000Z') });
    const { service, update, create } = setup({ status: 'ACTIVE', trialEndsAt: at('2027-02-18T00:00:00.000Z'), currentPeriodEnd: at('2027-03-18T00:00:00.000Z'), pricePerMonth: 499 });
    await service.recordPayment(GYM, { months: 12, amount: 4999, method: 'BANK_TRANSFER' }, 'admin-1');
    expect(update.mock.calls[0]![0].data).toMatchObject({ currentPeriodStart: at('2027-03-18T00:00:00.000Z'), currentPeriodEnd: at('2028-03-18T00:00:00.000Z') });
    expect(create.mock.calls[0]![0].data).toMatchObject({ amount: 4999 });
    vi.useRealTimers();
  });

  it('starts today for a read-only gym, and audits who recorded it', async () => {
    vi.useFakeTimers({ now: at('2027-04-01T00:00:00.000Z') });
    const { service, update, audit } = setup({ status: 'READ_ONLY', trialEndsAt: at('2027-02-18T00:00:00.000Z'), currentPeriodEnd: null, pricePerMonth: 499 });
    await service.recordPayment(GYM, { months: 1, method: 'UPI' }, 'admin-1');
    expect(update.mock.calls[0]![0].data).toMatchObject({ currentPeriodStart: at('2027-04-01T00:00:00.000Z'), currentPeriodEnd: at('2027-05-01T00:00:00.000Z') });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorId: 'admin-1', action: 'subscription.payment_recorded' }) }));
    vi.useRealTimers();
  });
});
