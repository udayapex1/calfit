import { z } from 'zod';
import { isUuid } from '../common/uuid.js';
import { EXERCISE_KEYS } from '../workouts/workouts.constants.js';
import { CHALLENGE_DAYS } from './together.constants.js';

export const codeSchema = z.strictObject({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') });
export const inviteSchema = z.strictObject({ userId: z.string().refine(isUuid, 'userId is not valid') });
export const answerSchema = z.strictObject({ accept: z.boolean() });

export const challengeSchema = z
  .strictObject({
    userId: z.string().refine(isUuid, 'userId is not valid'),
    kind: z.enum(['CHECK_INS', 'LIFT']),
    exercise: z.enum(EXERCISE_KEYS).optional(),
    days: z.union(CHALLENGE_DAYS.map((d) => z.literal(d)) as [z.ZodLiteral<3>, z.ZodLiteral<7>, z.ZodLiteral<14>]),
  })
  .refine((v) => v.kind !== 'LIFT' || !!v.exercise, { message: 'Choose an exercise', path: ['exercise'] });
export type ChallengeDto = z.infer<typeof challengeSchema>;
