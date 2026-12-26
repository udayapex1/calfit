import { z } from 'zod';
import { isUuid } from '../common/uuid.js';
import { EXERCISE_KEYS } from '../workouts/workouts.constants.js';
import { GROUP_DAYS } from './community.constants.js';

export const saySchema = z.strictObject({ text: z.string().trim().min(1).max(1000) });
export const pageSchema = z.strictObject({
  after: z.string().datetime({ offset: true }).optional(),
  before: z.string().datetime({ offset: true }).optional(),
});
export type PageQuery = z.infer<typeof pageSchema>;
export const chatSettingSchema = z.strictObject({ allowed: z.boolean() });

/** Leaves room for one rest day a week. */
export const maxGoal = (days: number) => days - Math.floor(days / 7);

export const groupChallengeSchema = z
  .strictObject({
    scope: z.enum(['GYM', 'FRIENDS']),
    gymId: z.string().refine(isUuid, 'gymId is not valid').optional(),
    kind: z.enum(['CHECK_INS', 'LIFT']),
    goal: z.number().int().min(1).optional(),
    exercise: z.enum(EXERCISE_KEYS).optional(),
    days: z.union(GROUP_DAYS.map((d) => z.literal(d)) as [z.ZodLiteral<7>, z.ZodLiteral<14>, z.ZodLiteral<30>]),
  })
  .refine((v) => v.scope !== 'GYM' || !!v.gymId, { message: 'Choose the gym', path: ['gymId'] })
  .refine((v) => v.kind !== 'LIFT' || !!v.exercise, { message: 'Choose a lift', path: ['exercise'] })
  .refine((v) => v.kind !== 'CHECK_INS' || (!!v.goal && v.goal <= maxGoal(v.days)), { message: 'The goal leaves one rest day a week', path: ['goal'] });
export type GroupChallengeDto = z.infer<typeof groupChallengeSchema>;
