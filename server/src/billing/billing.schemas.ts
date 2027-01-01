import { z } from 'zod';
import { normalizePhone } from '../demo-requests/demo-requests.schemas.js';

export const PLAN_IDS = ['MONTHLY', 'YEARLY'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

// Yearly: ten months' price, rounded up to the next ...99 (₹499 a month: ₹4,999 a year, two months free).
export const yearlyPrice = (pricePerMonth: number) => Math.ceil((pricePerMonth * 10) / 100) * 100 - 1;

export function billingPlans(pricePerMonth: number) {
  return [
    { id: 'MONTHLY' as const, months: 1, amount: pricePerMonth },
    { id: 'YEARLY' as const, months: 12, amount: yearlyPrice(pricePerMonth) },
  ];
}

export const checkoutSchema = z.object({
  plan: z.enum(PLAN_IDS, { message: 'Choose monthly or yearly' }),
  // Cashfree needs the payer's mobile number for the receipt and UPI.
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .pipe(z.string().regex(/^\+91[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')),
});
export type CheckoutDto = z.infer<typeof checkoutSchema>;
