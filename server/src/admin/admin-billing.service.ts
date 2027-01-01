import { Injectable } from '@nestjs/common';
import { isUuid } from '../common/uuid.js';
import { GRACE_DAYS } from '../gyms/gym.constants.js';
import { addCalendarMonths, effectiveSubscriptionStatus } from '../gyms/trial.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminService } from './admin.service.js';
import type { RecordPaymentDto } from './admin.schemas.js';

const DAY = 86_400_000;

// The gym's CALFIT subscription payments. Until online billing exists, owners pay CALFIT by UPI or bank transfer and
// an admin records each payment here: that makes the gym ACTIVE and moves its paid-until date forward.
@Injectable()
export class AdminBillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admin: AdminService,
  ) {}

  async invoices(gymId: string) {
    if (!isUuid(gymId)) throw this.admin.subscriptionNotFound();
    const items = await this.prisma.gymInvoice.findMany({
      where: { gymId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    return { items: items.map((i) => ({ ...i, amount: Number(i.amount), gstAmount: Number(i.gstAmount) })) };
  }

  // A new period starts when the current one (or a running trial) ends, so paying early never loses days.
  // The gym keeps working for GRACE_DAYS after the period ends, then becomes read-only.
  async recordPayment(gymId: string, dto: RecordPaymentDto, actorId: string, ip?: string) {
    if (!isUuid(gymId)) throw this.admin.subscriptionNotFound();
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.gymSubscription.findUnique({ where: { gymId } });
      if (!sub) throw this.admin.subscriptionNotFound();

      const later = (a: Date, b: Date | null) => (b && b > a ? b : a);
      let start = now;
      if (sub.status === 'TRIAL') start = later(start, sub.trialEndsAt);
      if (sub.status === 'ACTIVE' || sub.status === 'GRACE') start = later(start, sub.currentPeriodEnd);
      const end = addCalendarMonths(start, dto.months);
      const amount = dto.amount ?? Number(sub.pricePerMonth) * dto.months;

      const saved = await tx.gymSubscription.update({
        where: { gymId },
        data: {
          status: 'ACTIVE',
          currentPeriodStart: start,
          currentPeriodEnd: end,
          graceEndsAt: new Date(end.getTime() + GRACE_DAYS * DAY),
          cancelledAt: null,
        },
      });
      const invoice = await tx.gymInvoice.create({
        data: {
          gymId,
          amount,
          status: 'PAID',
          periodStart: start,
          periodEnd: end,
          paidAt: now,
          method: dto.method,
          reference: dto.reference ?? null,
          note: dto.note ?? null,
          recordedById: actorId,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          gymId,
          action: 'subscription.payment_recorded',
          entityType: 'gym_invoice',
          entityId: invoice.id,
          metadata: {
            amount,
            months: dto.months,
            method: dto.method,
            fromStatus: sub.status,
            paidUntil: end.toISOString(),
            ...(dto.reference ? { reference: dto.reference } : {}),
          },
          ip: ip ?? null,
        },
      });
      return {
        invoice: { ...invoice, amount: Number(invoice.amount), gstAmount: Number(invoice.gstAmount) },
        subscription: {
          status: effectiveSubscriptionStatus(saved, now) ?? saved.status,
          currentPeriodStart: saved.currentPeriodStart,
          currentPeriodEnd: saved.currentPeriodEnd,
          graceEndsAt: saved.graceEndsAt,
        },
      };
    });
  }
}
