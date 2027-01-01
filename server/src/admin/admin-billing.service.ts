import { Injectable } from '@nestjs/common';
import { isUuid } from '../common/uuid.js';
import { addPaidPeriod } from '../gyms/paid-period.js';
import { effectiveSubscriptionStatus } from '../gyms/trial.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminService } from './admin.service.js';
import type { RecordPaymentDto } from './admin.schemas.js';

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

  // See addPaidPeriod: the period starts when the current one (or a running trial) ends.
  async recordPayment(gymId: string, dto: RecordPaymentDto, actorId: string, ip?: string) {
    if (!isUuid(gymId)) throw this.admin.subscriptionNotFound();
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const paid = await addPaidPeriod(tx, {
        gymId,
        months: dto.months,
        amount: dto.amount,
        method: dto.method,
        reference: dto.reference,
        note: dto.note,
        recordedById: actorId,
        now,
      });
      if (!paid) throw this.admin.subscriptionNotFound();
      const { before: sub, saved, invoice, end, amount } = paid;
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
