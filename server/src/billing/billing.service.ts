import { randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { GymPaymentOrder, PaymentMethod } from '../generated/prisma/client.js';
import type { Env } from '../config/env.schema.js';
import { EmailService } from '../email/email.service.js';
import { GymAccessService } from '../gyms/gym-access.service.js';
import { conflict, gymSuspended, tooMany } from '../gyms/gym-errors.js';
import { addPaidPeriod } from '../gyms/paid-period.js';
import { effectiveSubscriptionStatus } from '../gyms/trial.js';
import { EMAIL_SWITCH } from '../notifications/notification-policy.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { billingPlans, type CheckoutDto } from './billing.schemas.js';
import { CashfreeClient, paymentsUnavailable, type CashfreePayment } from './cashfree.client.js';

const MINUTE = 60_000;
const ORDER_TTL_MINUTES = 30;
const ORDERS_PER_GYM_PER_HOUR = 10;
const MAX_PAID_AHEAD_DAYS = 400; // no paying more than about a year ahead
const DAY = 86_400_000;

const orderNotFound = () => new NotFoundException({ code: 'PAYMENT_ORDER_NOT_FOUND', message: 'Payment not found.' });
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const istDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

function methodOf(group: string | undefined): PaymentMethod {
  const g = (group ?? '').toLowerCase();
  if (g.includes('upi')) return 'UPI';
  if (g.includes('card')) return 'CARD';
  if (g.includes('net_banking') || g.includes('netbanking')) return 'BANK_TRANSFER';
  return 'OTHER';
}

interface WebhookBody {
  type?: string;
  data?: {
    order?: { order_id?: string; order_amount?: number | string; order_currency?: string };
    payment?: CashfreePayment;
    error_details?: { error_description?: string; error_reason?: string };
  };
}

// Owners pay CALFIT online through Cashfree's hosted checkout. The browser is never trusted: a payment counts only
// when Cashfree's signed webhook says so, or when the server asks Cashfree about the order itself.
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: GymAccessService,
    private readonly cashfree: CashfreeClient,
    private readonly email: EmailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async summary(userId: string, gymId: string) {
    await this.access.requireOwner(userId, gymId);
    const now = new Date();
    const [sub, invoices] = await Promise.all([
      this.prisma.gymSubscription.findUnique({ where: { gymId } }),
      this.prisma.gymInvoice.findMany({
        where: { gymId, status: 'PAID' },
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        take: 50,
        select: { id: true, amount: true, periodStart: true, periodEnd: true, method: true, paidAt: true, providerPaymentId: true },
      }),
    ]);
    const price = Number(sub?.pricePerMonth ?? 499);
    return {
      online: this.cashfree.enabled,
      mode: this.cashfree.mode,
      plans: billingPlans(price),
      subscription: sub
        ? {
            status: effectiveSubscriptionStatus(sub, now) ?? sub.status,
            trialEndsAt: sub.trialEndsAt,
            currentPeriodEnd: sub.currentPeriodEnd,
            graceEndsAt: sub.graceEndsAt,
            pricePerMonth: price,
          }
        : null,
      invoices: invoices.map((i) => ({
        id: i.id,
        amount: Number(i.amount),
        periodStart: i.periodStart,
        periodEnd: i.periodEnd,
        method: i.method,
        paidAt: i.paidAt,
        online: !!i.providerPaymentId,
      })),
    };
  }

  // Creates the order at Cashfree and returns the session the dashboard opens Cashfree's checkout with.
  // Read-only gyms may pay (that is how they get out of it); suspended ones may not.
  async checkout(userId: string, gymId: string, dto: CheckoutDto) {
    const access = await this.access.requireOwner(userId, gymId);
    if (access.gymStatus === 'SUSPENDED') throw gymSuspended();
    if (!this.cashfree.enabled) throw paymentsUnavailable();
    const now = new Date();

    const [sub, user, recent] = await Promise.all([
      this.prisma.gymSubscription.findUnique({ where: { gymId } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
      this.prisma.gymPaymentOrder.count({ where: { gymId, createdAt: { gte: new Date(now.getTime() - 60 * MINUTE) } } }),
    ]);
    if (!sub) throw orderNotFound();
    if (recent >= ORDERS_PER_GYM_PER_HOUR) throw tooMany('TOO_MANY_PAYMENT_TRIES', 'Too many payment tries. Please wait an hour and try again.');
    const status = effectiveSubscriptionStatus(sub, now);
    if ((status === 'ACTIVE' || status === 'GRACE') && sub.currentPeriodEnd && sub.currentPeriodEnd.getTime() > now.getTime() + MAX_PAID_AHEAD_DAYS * DAY) {
      throw conflict('PAID_AHEAD', `Your plan is already paid until ${istDate(sub.currentPeriodEnd)}.`);
    }

    const plan = billingPlans(Number(sub.pricePerMonth)).find((p) => p.id === dto.plan)!;
    const orderId = `calfit_${randomBytes(16).toString('hex')}`;
    const expiresAt = new Date(now.getTime() + ORDER_TTL_MINUTES * MINUTE);
    const order = await this.prisma.gymPaymentOrder.create({
      data: { orderId, gymId, userId, months: plan.months, amount: plan.amount, expiresAt },
    });

    const dashboard = this.config.get('DASHBOARD_URL', { infer: true });
    const api = this.config.get('PUBLIC_URL', { infer: true }) ?? this.config.get('RENDER_EXTERNAL_URL', { infer: true });
    const name = user?.name?.trim();
    try {
      const cf = await this.cashfree.createOrder({
        order_id: orderId,
        order_amount: plan.amount,
        order_currency: 'INR',
        customer_details: {
          customer_id: userId.replace(/-/g, ''),
          customer_phone: dto.phone.slice(3), // Cashfree takes the 10 digits
          ...(name && name.length >= 3 ? { customer_name: name.slice(0, 100) } : {}),
          ...(user?.email ? { customer_email: user.email } : {}),
        },
        order_meta: {
          return_url: `${dashboard}/?billing_order=${orderId}&gym=${gymId}#/billing`,
          // Webhooks need a public https address; without one, the dashboard's check after paying still works.
          ...(api?.startsWith('https://') ? { notify_url: `${api.replace(/\/+$/, '')}/api/v1/billing/cashfree/webhook` } : {}),
        },
        order_expiry_time: expiresAt.toISOString(),
        order_tags: { gymId, plan: plan.id },
      });
      if (!cf.payment_session_id) throw paymentsUnavailable();
      await this.prisma.gymPaymentOrder.update({ where: { id: order.id }, data: { cfOrderId: cf.cf_order_id != null ? String(cf.cf_order_id) : null } });
      return { orderId, paymentSessionId: cf.payment_session_id, mode: this.cashfree.mode, amount: plan.amount, months: plan.months };
    } catch (e) {
      await this.prisma.gymPaymentOrder.update({ where: { id: order.id }, data: { status: 'FAILED', failureReason: 'Could not start the payment' } });
      throw e;
    }
  }

  // The dashboard calls this when Cashfree sends the owner back. Asks Cashfree, so it works even if a webhook is late.
  async check(userId: string, gymId: string, orderId: string) {
    await this.access.requireOwner(userId, gymId);
    const order = await this.prisma.gymPaymentOrder.findUnique({ where: { orderId } });
    if (!order || order.gymId !== gymId) throw orderNotFound();
    if (order.status === 'PENDING' || order.status === 'EXPIRED') await this.refresh(order);
    return this.view(order.id);
  }

  async webhook(rawBody: Buffer | undefined, timestamp: string | undefined, signature: string | undefined) {
    if (!this.cashfree.enabled) throw paymentsUnavailable();
    if (!rawBody || !this.cashfree.verifySignature(rawBody, timestamp, signature)) {
      throw new UnauthorizedException({ code: 'BAD_SIGNATURE', message: 'Signature check failed.' });
    }
    let body: WebhookBody;
    try {
      body = JSON.parse(rawBody.toString('utf8')) as WebhookBody;
    } catch {
      throw new BadRequestException({ code: 'BAD_WEBHOOK', message: 'Not JSON.' });
    }
    const orderId = body.data?.order?.order_id;
    const order = orderId ? await this.prisma.gymPaymentOrder.findUnique({ where: { orderId } }) : null;
    if (!order) return { ok: true }; // not ours (another product on the same account) or a test ping

    const payment = body.data?.payment;
    if (body.type === 'PAYMENT_SUCCESS_WEBHOOK' && payment?.payment_status === 'SUCCESS') {
      if (!this.sameAmount(order, body.data?.order?.order_amount, body.data?.order?.order_currency)) {
        this.logger.error(`Payment for order ${order.id} does not match its amount; not applied`);
        return { ok: true };
      }
      await this.settle(order, payment);
    } else if (body.type === 'PAYMENT_FAILED_WEBHOOK' || body.type === 'PAYMENT_USER_DROPPED_WEBHOOK') {
      const reason = body.data?.error_details?.error_description ?? payment?.payment_message ?? 'Payment not completed';
      await this.prisma.gymPaymentOrder.updateMany({ where: { id: order.id, status: 'PENDING' }, data: { failureReason: reason.slice(0, 200) } });
    }
    return { ok: true };
  }

  private sameAmount(order: GymPaymentOrder, amount: unknown, currency: unknown) {
    return (currency === undefined || currency === 'INR') && Math.abs(Number(amount) - Number(order.amount)) < 0.005;
  }

  private async refresh(order: GymPaymentOrder) {
    const cf = await this.cashfree.getOrder(order.orderId);
    if (cf.order_status === 'PAID') {
      if (!this.sameAmount(order, cf.order_amount, cf.order_currency)) {
        this.logger.error(`Order ${order.id} was paid with a different amount; not applied`);
        return;
      }
      const payments = await this.cashfree.getPayments(order.orderId);
      const paid = payments.find((p) => p.payment_status === 'SUCCESS');
      if (paid) await this.settle(order, paid);
    } else if (cf.order_status === 'EXPIRED' || cf.order_status === 'TERMINATED') {
      await this.prisma.gymPaymentOrder.updateMany({ where: { id: order.id, status: 'PENDING' }, data: { status: 'EXPIRED' } });
    }
  }

  // Once per order, whoever gets here first (webhook or check): the claim on the order row decides.
  private async settle(order: GymPaymentOrder, payment: CashfreePayment) {
    const now = new Date();
    const cfPaymentId = String(payment.cf_payment_id);
    const result = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.gymPaymentOrder.updateMany({
        where: { id: order.id, status: { not: 'PAID' } },
        data: { status: 'PAID', paidAt: now, cfPaymentId, paymentGroup: payment.payment_group ?? null, failureReason: null },
      });
      if (claimed.count === 0) return null;
      const method = methodOf(payment.payment_group);
      const paid = await addPaidPeriod(tx, {
        gymId: order.gymId,
        months: order.months,
        amount: Number(order.amount),
        method,
        reference: payment.bank_reference ? String(payment.bank_reference).slice(0, 100) : null,
        note: 'Paid online (Cashfree)',
        providerPaymentId: cfPaymentId,
        now,
      });
      if (!paid) throw orderNotFound();
      await tx.gymPaymentOrder.update({ where: { id: order.id }, data: { invoiceId: paid.invoice.id } });
      await tx.auditLog.create({
        data: {
          actorId: order.userId,
          gymId: order.gymId,
          action: 'subscription.paid_online',
          entityType: 'gym_invoice',
          entityId: paid.invoice.id,
          metadata: {
            amount: paid.amount,
            months: order.months,
            method,
            provider: 'cashfree',
            orderId: order.orderId,
            fromStatus: paid.before.status,
            paidUntil: paid.end.toISOString(),
          },
        },
      });
      return paid;
    });
    if (result) {
      this.logger.log(`Gym ${order.gymId} paid online for ${order.months} month(s)`);
      await this.receipt(order, result.end, cfPaymentId).catch(() => undefined);
    }
  }

  private async receipt(order: GymPaymentOrder, paidUntil: Date, cfPaymentId: string) {
    const [user, gym] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: order.userId }, select: { email: true, status: true } }),
      this.prisma.gym.findUnique({ where: { id: order.gymId }, select: { name: true } }),
    ]);
    if (!user?.email || user.status !== 'ACTIVE' || !gym) return;
    const dashboard = this.config.get('DASHBOARD_URL', { infer: true });
    await this.email.send([
      {
        userId: order.userId,
        to: user.email,
        subject: `Payment received: ${gym.name} is paid until ${istDate(paidUntil)}`,
        switch: EMAIL_SWITCH.gym,
        letter: {
          look: 'paid',
          from: 'CALFIT received your payment',
          title: rupees(Number(order.amount)),
          rows: [
            ['Gym', gym.name],
            ['Plan', order.months === 12 ? '1 year' : `${order.months} month${order.months === 1 ? '' : 's'}`],
            ['Paid until', istDate(paidUntil)],
            ['Payment id', cfPaymentId],
          ],
          button: { label: 'See your plan', url: `${dashboard}/#/billing` },
        },
      },
    ]);
  }

  private async view(id: string) {
    const order = await this.prisma.gymPaymentOrder.findUniqueOrThrow({ where: { id } });
    const sub = order.status === 'PAID' ? await this.prisma.gymSubscription.findUnique({ where: { gymId: order.gymId } }) : null;
    return {
      orderId: order.orderId,
      status: order.status,
      amount: Number(order.amount),
      months: order.months,
      failureReason: order.failureReason,
      paidUntil: sub?.currentPeriodEnd ?? null,
    };
  }
}
