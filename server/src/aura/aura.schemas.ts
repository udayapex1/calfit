import { z } from 'zod';
import { EXERCISE_KEYS } from '../workouts/workouts.constants.js';

const flag = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);

export const boardSchema = z.object({
  gymId: z.uuid(),
  board: z.enum(['STREAK', 'STRENGTH', 'VOLUME', 'CONSISTENCY']).default('STREAK'),
  scope: z.enum(['GYM', 'CITY', 'FRIENDS']).default('GYM'),
  period: z.enum(['WEEK', 'MONTH', 'ALL']).default('MONTH'), // volume and consistency
  exercise: z.enum(EXERCISE_KEYS).default('SQUAT'), // strength
  longest: flag.default(false), // streak: longest ever instead of current
  weightClass: flag.default(false), // strength and volume: only people in my weight class
});
export type BoardQuery = z.infer<typeof boardSchema>;

export const auraSettingsSchema = z
  .strictObject({
    cityBoard: z.boolean().optional(),
    strengthBoard: z.boolean().optional(),
    volumeBoard: z.boolean().optional(),
    bodyWeightKg: z.number().min(30).max(250).nullable().optional(),
    strengthFormula: z.enum(['MEN', 'WOMEN']).nullable().optional(),
  })
  .refine((s) => Object.values(s).some((v) => v !== undefined), 'Nothing to change');
export type AuraSettingsChange = z.infer<typeof auraSettingsSchema>;
