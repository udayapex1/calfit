import { z } from 'zod';
import { isUuid } from '../common/uuid.js';
import { isoDateSchema } from '../gyms/gyms.schemas.js';
import {
  EXERCISE_KEYS,
  MAX_EXERCISES_PER_WORKOUT,
  MAX_REPS,
  MAX_SETS_PER_EXERCISE,
  MAX_WEIGHT_KG,
  PAGE_DEFAULT_LIMIT,
  PAGE_MAX_LIMIT,
} from './workouts.constants.js';

const line = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} can be at most ${max} characters`)
    .refine((v) => !/[\u0000-\u001F\u007F]/.test(v), `${label} contains invalid characters`)
    .transform((v) => v.replace(/\s+/g, ' '));

const uuid = (label: string) => z.string().refine(isUuid, `${label} is not valid`);

const setSchema = z.object({
  reps: z.number().int('Reps must be a whole number').min(1, 'Reps must be at least 1').max(MAX_REPS, `Reps can be at most ${MAX_REPS}`),
  // 0 is a bodyweight set.
  weightKg: z
    .number()
    .min(0, 'Weight cannot be negative')
    .max(MAX_WEIGHT_KG, `Weight can be at most ${MAX_WEIGHT_KG} kg`)
    .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, 'Weight can have at most two decimal places'),
});

export const workoutSchema = z.object({
  // Made by the app, so that a request sent twice on a bad connection saves one workout.
  id: uuid('id').transform((v) => v.toLowerCase()).optional(),
  gymId: uuid('gymId').optional(),
  loggedOn: isoDateSchema.optional(),
  title: line('Title', 60).optional(),
  durationMin: z.number().int('Duration must be a whole number').min(1).max(600, 'Duration can be at most 600 minutes').optional(),
  exercises: z
    .array(
      z
        .object({
          exercise: z.enum(EXERCISE_KEYS, 'Unknown exercise').optional(),
          name: line('Exercise name', 60).optional(),
          sets: z.array(setSchema).min(1, 'Add at least one set').max(MAX_SETS_PER_EXERCISE, `An exercise can have at most ${MAX_SETS_PER_EXERCISE} sets`),
        })
        .refine((v) => (v.exercise === undefined) !== (v.name === undefined), 'Choose an exercise from the list or name your own'),
    )
    .min(1, 'Add at least one exercise')
    .max(MAX_EXERCISES_PER_WORKOUT, `A workout can have at most ${MAX_EXERCISES_PER_WORKOUT} exercises`),
});
export type WorkoutDto = z.infer<typeof workoutSchema>;

export const workoutListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(PAGE_MAX_LIMIT).default(PAGE_DEFAULT_LIMIT),
  cursor: z.string().refine(isUuid, 'Invalid cursor').optional(),
});
export type WorkoutListQuery = z.infer<typeof workoutListQuerySchema>;

export const exerciseKeySchema = z.object({ exercise: z.enum(EXERCISE_KEYS, 'Unknown exercise') });

export const leaderboardQuerySchema = z.object({
  exercise: z.enum(EXERCISE_KEYS, 'Unknown exercise'),
  verified: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
});
export type LeaderboardQuery = z.infer<typeof leaderboardQuerySchema>;

export const reviewLiftSchema = z.strictObject({ approve: z.boolean() });
export type ReviewLiftDto = z.infer<typeof reviewLiftSchema>;
