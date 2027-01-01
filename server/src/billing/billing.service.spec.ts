import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { yearlyPrice } from './billing.schemas.js';
import { BillingService } from './billing.service.js';
import { CashfreeClient, cashfreeSignatureValid } from './cashfree.client.js';

const GYM = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const SECRET = 'test-secret';
const at = (iso: string) => new Date(iso);
const sign = (ts: string, body: string, secret = SECRET) => createHmac('sha256', secret).update(ts + body).digest('base64');

const ENV: Record<string, unknown> = {
  CASHFREE_ENV: 'sandbox',
  CASHFREE_CLIENT_ID: 'id',
  CASHFREE_CLIENT_SECRET: SECRET,
  DASHBOARD_URL: 'https://dashboard.calfit.co.in',
  PUBLIC_URL: 'https://api.calfit.co.in',
};

function setup({ env = ENV, orderStatus = 'PENDING', gymStatus = 'ACTIVE', recent = 0 } = {}) {
  const config = { get: (k: string) => env[k] };
  const order = {
    id: 'o1', orderId: 'calfit_abc', gymId: GYM, userId: OWNER, months: 12, amount: 4999, status: orderStatus,
    failureReason: null,
  };
  const sub = { gymId: GYM, status: 'TRIAL', trialEndsAt: at('2027-02-18T00:00:00.000Z'), currentPeriodEnd: null, graceEndsAt: null, pricePerMonth: 499 };
  let claimed = orderStatus === 'PAID';
  const tx = {
    $queryRaw: vi.fn(async () => []),
    gymPaymentOrder: {
      updateMany: vi.fn(async () => {
        if (claimed) return { count: 0 };
        claimed = true;
        return { count: 1 };
      }),
      update: vi.fn(async () => order),
    },
    gymSubscription: { findUnique: vi.fn(async () => sub), update: vi.fn(async ({ data }: { data: object }) => ({ ...sub, ...data })) },
    gymInvoice: { create: vi.fn(async ({ data }: { data: object }) => ({ id: 'inv1', ...data })) },
    auditLog: { create: vi.fn(async () => ({})) },
  };
  const prisma = {
    ...tx,
    $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    gymPaymentOrder: {
      ...tx.gymPaymentOrder,
      findUnique: vi.fn(async ({ where }: { where: { orderId?: string } }) => (where.orderId === order.orderId ? order : null)),
      findUniqueOrThrow: vi.fn(async () => ({ ...order, status: claimed ? 'PAID' : order.status })),
      create: vi.fn(async ({ data }: { data: object }) => ({ id: 'o2', ...data })),
      count: vi.fn(async () => recent),
    },
    user: { findUnique: vi.fn(async () => ({ name: 'Vikram Rao', email: 'v@example.com', status: 'ACTIVE' })) },
    gym: { findUnique: vi.fn(async () => ({ name: 'Iron Den' })) },
  };
  const access = { requireOwner: vi.fn(async () => ({ gymId: GYM, roles: ['OWNER'], gymStatus, subscriptionStatus: 'TRIAL', trialEndsAt: sub.trialEndsAt })) };
  const cashfree = new CashfreeClient(config as never);
  const email = { send: vi.fn(async () => undefined) };
  const service = new BillingService(prisma as never, access as never, cashfree, email as never, config as never);
  return { service, prisma, tx, cashfree, email, order };
}

const success = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    type: 'PAYMENT_SUCCESS_WEBHOOK',
    data: {
      order: { order_id: 'calfit_abc', order_amount: 4999.0, order_currency: 'INR' },
      payment: { cf_payment_id: '5114910', payment_status: 'SUCCESS', payment_amount: 4999, payment_group: 'upi', bank_reference: '123456' },
      ...over,
    },
  });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('cashfreeSignatureValid', () => {
  it('accepts Cashfree\u2019s signature and refuses a changed body, wrong secret or junk', () => {
    const body = success();
    expect(cashfreeSignatureValid(SECRET, Buffer.from(body), '1700000000', sign('1700000000', body))).toBe(true);
    expect(cashfreeSignatureValid(SECRET, Buffer.from(body.replace('"upi"', '"card"')), '1700000000', sign('1700000000', body))).toBe(false);
    expect(cashfreeSignatureValid(SECRET, Buffer.from(body), '1700000000', sign('1700000000', body, 'other'))).toBe(false);
    expect(cashfreeSignatureValid(SECRET, Buffer.from(body), '1700000000', 'abc')).toBe(false);
  });
});

describe('yearlyPrice', () => {
  it('is ten months, rounded up to ...99', () => {
    expect(yearlyPrice(499)).toBe(4999);
    expect(yearlyPrice(399)).toBe(3999);
    expect(yearlyPrice(500)).toBe(4999);
  });
});

describe('BillingService.webhook', () => {
  it('refuses a missing or wrong signature', async () => {
    const { service, tx } = setup();
    const body = success();
    await expect(service.webhook(Buffer.from(body), '1', undefined)).rejects.toMatchObject({ status: 401 });
    await expect(service.webhook(Buffer.from(body), '1', sign('2', body))).rejects.toMatchObject({ status: 401 });
    expect(tx.gymInvoice.create).not.toHaveBeenCalled();
  });

  it('a paid order adds the year after the trial, once, even if Cashfree sends it twice', async () => {
    vi.useFakeTimers({ now: at('2027-01-10T00:00:00.000Z') });
    const { service, tx, email } = setup();
    const body = success();
    await service.webhook(Buffer.from(body), '1', sign('1', body));
    await service.webhook(Buffer.from(body), '1', sign('1', body));
    expect(tx.gymInvoice.create).toHaveBeenCalledTimes(1);
    expect(tx.gymSubscription.update.mock.calls[0]![0].data).toMatchObject({
      status: 'ACTIVE',
      currentPeriodStart: at('2027-02-18T00:00:00.000Z'),
      currentPeriodEnd: at('2028-02-18T00:00:00.000Z'),
    });
    expect(tx.gymInvoice.create.mock.calls[0]![0].data).toMatchObject({ amount: 4999, method: 'UPI', providerPaymentId: '5114910', reference: '123456' });
    expect(tx.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'subscription.paid_online', actorId: OWNER }) }));
    expect(email.send).toHaveBeenCalledTimes(1);
  });

  it('does not apply a payment whose amount differs from the order', async () => {
    const { service, tx } = setup();
    const body = success({ order: { order_id: 'calfit_abc', order_amount: 1, order_currency: 'INR' } });
    await expect(service.webhook(Buffer.from(body), '1', sign('1', body))).resolves.toEqual({ ok: true });
    expect(tx.gymInvoice.create).not.toHaveBeenCalled();
  });

  it('ignores orders that are not ours, and notes failed tries without changing the plan', async () => {
    const { service, tx } = setup();
    const other = success({ order: { order_id: 'someone_else', order_amount: 4999 } });
    await expect(service.webhook(Buffer.from(other), '1', sign('1', other))).resolves.toEqual({ ok: true });
    const failed = JSON.stringify({ type: 'PAYMENT_FAILED_WEBHOOK', data: { order: { order_id: 'calfit_abc' }, payment: { payment_status: 'FAILED' }, error_details: { error_description: 'Bank declined' } } });
    await service.webhook(Buffer.from(failed), '1', sign('1', failed));
    expect(tx.gymPaymentOrder.updateMany).toHaveBeenCalledWith({ where: { id: 'o1', status: 'PENDING' }, data: { failureReason: 'Bank declined' } });
    expect(tx.gymInvoice.create).not.toHaveBeenCalled();
  });
});

describe('BillingService.checkout', () => {
  it('creates the Cashfree order with the yearly price, the 10-digit phone and the return address', async () => {
    const { service, prisma } = setup();
    const fetch = vi.fn(async () => new Response(JSON.stringify({ cf_order_id: 99, order_status: 'ACTIVE', payment_session_id: 'session_x' }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    const r = await service.checkout(OWNER, GYM, { plan: 'YEARLY', phone: '+919876543210' });
    expect(r).toMatchObject({ paymentSessionId: 'session_x', mode: 'sandbox', amount: 4999, months: 12 });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://sandbox.cashfree.com/pg/orders');
    const sent = JSON.parse(init.body as string);
    expect(sent).toMatchObject({
      order_amount: 4999,
      order_currency: 'INR',
      customer_details: { customer_phone: '9876543210', customer_email: 'v@example.com' },
      order_meta: { notify_url: 'https://api.calfit.co.in/api/v1/billing/cashfree/webhook' },
    });
    expect(sent.order_meta.return_url).toBe(`https://dashboard.calfit.co.in/?billing_order=${sent.order_id}&gym=${GYM}#/billing`);
    expect(sent.order_id).toMatch(/^calfit_[0-9a-f]{32}$/);
    expect(prisma.gymPaymentOrder.create).toHaveBeenCalledWith({ data: expect.objectContaining({ months: 12, amount: 4999 }) });
  });

  it('is refused when payments are off, the gym is suspended, or after too many tries', async () => {
    await expect(setup({ env: { ...ENV, CASHFREE_CLIENT_ID: undefined } }).service.checkout(OWNER, GYM, { plan: 'MONTHLY', phone: '+919876543210' })).rejects.toMatchObject({ status: 503 });
    await expect(setup({ gymStatus: 'SUSPENDED' }).service.checkout(OWNER, GYM, { plan: 'MONTHLY', phone: '+919876543210' })).rejects.toMatchObject({ status: 403 });
    await expect(setup({ recent: 10 }).service.checkout(OWNER, GYM, { plan: 'MONTHLY', phone: '+919876543210' })).rejects.toMatchObject({ status: 429 });
  });

  it('marks the order failed when Cashfree refuses it', async () => {
    const { service, prisma } = setup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 'request_failed' }), { status: 400 })));
    await expect(service.checkout(OWNER, GYM, { plan: 'MONTHLY', phone: '+919876543210' })).rejects.toMatchObject({ status: 503 });
    expect(prisma.gymPaymentOrder.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }));
  });
});

describe('BillingService.check', () => {
  it('asks Cashfree, and applies a paid order found there (for when the webhook is late)', async () => {
    const { service, tx } = setup();
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      new Response(
        JSON.stringify(url.endsWith('/payments')
          ? [{ cf_payment_id: 7, payment_status: 'FAILED' }, { cf_payment_id: 8, payment_status: 'SUCCESS', payment_group: 'credit_card' }]
          : { order_id: 'calfit_abc', order_status: 'PAID', order_amount: 4999, order_currency: 'INR' }),
        { status: 200 },
      ),
    ));
    const r = await service.check(OWNER, GYM, 'calfit_abc');
    expect(r.status).toBe('PAID');
    expect(tx.gymInvoice.create.mock.calls[0]![0].data).toMatchObject({ method: 'CARD', providerPaymentId: '8' });
  });

  it('does not show another gym\u2019s order', async () => {
    const { service } = setup();
    await expect(service.check(OWNER, GYM, 'calfit_missing')).rejects.toMatchObject({ status: 404 });
  });
});
