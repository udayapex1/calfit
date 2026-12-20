import { z } from 'zod';
import { isUuid } from '../common/uuid.js';
import { CHEER_KINDS, PAGE_DEFAULT_LIMIT, PAGE_MAX_LIMIT } from './social.constants.js';

export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(PAGE_MAX_LIMIT).default(PAGE_DEFAULT_LIMIT),
  cursor: z.string().refine(isUuid, 'Invalid cursor').optional(),
});
export type PageQuery = z.infer<typeof pageSchema>;

export const feedSchema = pageSchema.extend({ scope: z.enum(['following', 'gym']).default('following') });
export type FeedQuery = z.infer<typeof feedSchema>;

export const searchSchema = z.object({
  q: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, '').replace(/\s+/g, ' '))
    .pipe(z.string().min(2, 'Type at least 2 characters').max(60, 'Search for at most 60 characters')),
});

export const sharingSchema = z
  .strictObject({
    shareAchievements: z.boolean().optional(),
    shareCheckIns: z.boolean().optional(),
    isDiscoverable: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Provide at least one setting');
export type SharingDto = z.infer<typeof sharingSchema>;

export const answerRequestSchema = z.strictObject({ accept: z.boolean() });
export type AnswerRequestDto = z.infer<typeof answerRequestSchema>;

export const cheerSchema = z.strictObject({ kind: z.enum(CHEER_KINDS, 'Unknown cheer') });
export type CheerDto = z.infer<typeof cheerSchema>;

export const reportSchema = z.strictObject({
  reason: z.enum(['SPAM', 'INAPPROPRIATE', 'HARASSMENT', 'FAKE_ACCOUNT', 'OTHER'], 'Choose a reason'),
  details: z.string().trim().max(500, 'Details can be at most 500 characters').optional(),
});
export type ReportDto = z.infer<typeof reportSchema>;
