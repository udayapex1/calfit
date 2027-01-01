import { z } from 'zod';

const limit = z.coerce.number().int().min(1).max(100).default(50);
const cursor = z.uuid().optional(); // the id of the last item already shown

export const listGymsSchema = z.object({
  q: z.string().trim().min(2).max(80).optional(), // part of the name or city, or the exact join code
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  subscriptionStatus: z.enum(['TRIAL', 'ACTIVE', 'GRACE', 'READ_ONLY']).optional(),
  limit,
  cursor,
});
export type ListGymsQuery = z.infer<typeof listGymsSchema>;

export const auditLogSchema = z.object({ limit, cursor });
export type AuditLogQuery = z.infer<typeof auditLogSchema>;

export const gymStatusSchema = z.strictObject({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(3).max(200), // kept in the audit log
});
export type GymStatusDto = z.infer<typeof gymStatusSchema>;

export const subscriptionSchema = z
  .strictObject({
    status: z.enum(['TRIAL', 'ACTIVE', 'READ_ONLY']).optional(),
    trialEndsAt: z.string().datetime({ offset: true }).optional(),
  })
  .refine((value) => value.status !== undefined || value.trialEndsAt !== undefined, 'Provide status or trialEndsAt');

export const listReportsSchema = z.object({
  status: z.enum(['OPEN', 'REVIEWING', 'ACTIONED', 'DISMISSED']).default('OPEN'),
  limit,
  cursor,
});
export type ListReportsQuery = z.infer<typeof listReportsSchema>;

export const resolveReportSchema = z.strictObject({
  action: z.enum(['DISMISS', 'REMOVE_POST', 'REMOVE_COMMENT', 'SUSPEND_USER']),
  note: z.string().trim().min(3).max(200).optional(),
});
export type ResolveReportDto = z.infer<typeof resolveReportSchema>;

export const userStatusSchema = z.strictObject({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(3).max(200),
});
export type UserStatusDto = z.infer<typeof userStatusSchema>;

// A payment to CALFIT made outside the app (UPI or bank transfer), recorded by an admin.
export const recordPaymentSchema = z.strictObject({
  months: z.number().int().min(1).max(24),
  amount: z.number().min(0).max(1_000_000).optional(), // default: the gym's monthly price times months
  method: z.enum(['UPI', 'BANK_TRANSFER', 'CASH', 'CARD', 'OTHER']),
  reference: z.string().trim().min(1).max(100).optional(),
  note: z.string().trim().min(1).max(200).optional(),
});
export type RecordPaymentDto = z.infer<typeof recordPaymentSchema>;

export const listUsersSchema = z.object({
  q: z.string().trim().min(2).max(80).optional(), // part of the name, username or email
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DELETED']).optional(),
  role: z.enum(['NONE', 'MODERATOR', 'ADMIN']).optional(),
  limit,
  cursor,
});
export type ListUsersQuery = z.infer<typeof listUsersSchema>;

export const activitySchema = z.object({ limit, cursor });
