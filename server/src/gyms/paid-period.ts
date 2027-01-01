import type { GymSubscription, PaymentMethod, Prisma } from '../generated/prisma/client.js';
import { GRACE_DAYS } from './gym.constants.js';
import { addCalendarMonths } from './trial.js';

const DAY = 86_400_000;

export interface PaidPeriodInput {
  gymId: string;
  months: number;
  amount?: number; // default: the gym's monthly price times months
  method: PaymentMethod | null;
  reference?: string | null;
  note?: string | null;
  recordedById?: string | null; // an admin who recorded it by hand
  providerPaymentId?: string | null; // Cashfree's payment id
  now: Date;
}

// One paid payment for the gym's CALFIT plan, inside the caller's transaction: makes the gym ACTIVE, moves its
// paid-until date forward and writes the PAID invoice. A new period starts when the current one (or a running trial)
// ends, so paying early never loses days. The gym keeps working for GRACE_DAYS after the period ends, then becomes
// read-only. The subscription row is locked first, so two payments at once cannot both start from the same date.
// Null when the gym has no subscription.
export async function addPaidPeriod(tx: Prisma.TransactionClient, input: PaidPeriodInput) {
  const { gymId, months, now } = input;
  await tx.$queryRaw`SELECT id FROM gym_subscriptions WHERE "gymId" = ${gymId}::uuid FOR UPDATE`;
  const before: GymSubscription | null = await tx.gymSubscription.findUnique({ where: { gymId } });
  if (!before) return null;

  const later = (a: Date, b: Date | null) => (b && b > a ? b : a);
  let start = now;
  if (before.status === 'TRIAL') start = later(start, before.trialEndsAt);
  if (before.status === 'ACTIVE' || before.status === 'GRACE') start = later(start, before.currentPeriodEnd);
  const end = addCalendarMonths(start, months);
  const amount = input.amount ?? Number(before.pricePerMonth) * months;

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
      method: input.method,
      reference: input.reference ?? null,
      note: input.note ?? null,
      recordedById: input.recordedById ?? null,
      providerPaymentId: input.providerPaymentId ?? null,
    },
  });
  return { before, saved, invoice, start, end, amount };
}
