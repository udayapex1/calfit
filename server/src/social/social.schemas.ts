import { z } from 'zod';
import { isUuid } from '../common/uuid.js';
import { uploadedPhotoSchema } from '../media/media.schemas.js';
import { CHEER_KINDS, MAX_CAPTION, MAX_COMMENT, PAGE_DEFAULT_LIMIT, PAGE_MAX_LIMIT } from './social.constants.js';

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

// Several lines are fine; other control characters and long runs of empty lines are not.
const written = (label: string, max: number) =>
  z
    .string()
    .transform((v) => v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').replace(/\n{3,}/g, '\n\n').trim())
    .pipe(z.string().max(max, `${label} can be at most ${max} characters`));

export const postSchema = z
  .strictObject({
    // Made by the app, so that a request sent twice on a bad connection makes one post.
    id: z.string().refine(isUuid, 'id is not valid').transform((v) => v.toLowerCase()).optional(),
    caption: written('A post', MAX_CAPTION).optional(),
    photo: uploadedPhotoSchema.optional(),
  })
  .refine((v) => !!v.caption || !!v.photo, { message: 'Write something or add a photo', path: ['caption'] });
export type PostDto = z.infer<typeof postSchema>;

export const commentSchema = z.strictObject({ body: written('A comment', MAX_COMMENT).pipe(z.string().min(1, 'Write something first')) });
export type CommentDto = z.infer<typeof commentSchema>;

// Hype: how hard, from 1 to 3.
export const hypeSchema = z.strictObject({ level: z.number().int().min(1).max(3).optional() });
