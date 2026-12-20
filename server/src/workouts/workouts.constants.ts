// The exercises that have personal records and a leaderboard. Anything else can be logged under its own name and
// counts towards volume only, because "my row" and "your row" cannot be compared.
// Keys are stored in the database: add new ones freely, never rename one.
export const EXERCISES = [
  { key: 'BENCH_PRESS', name: 'Bench press' },
  { key: 'SQUAT', name: 'Squat' },
  { key: 'DEADLIFT', name: 'Deadlift' },
  { key: 'OVERHEAD_PRESS', name: 'Overhead press' },
  { key: 'BARBELL_ROW', name: 'Barbell row' },
  { key: 'INCLINE_BENCH_PRESS', name: 'Incline bench press' },
  { key: 'FRONT_SQUAT', name: 'Front squat' },
  { key: 'ROMANIAN_DEADLIFT', name: 'Romanian deadlift' },
  { key: 'HIP_THRUST', name: 'Hip thrust' },
  { key: 'LEG_PRESS', name: 'Leg press' },
  { key: 'LAT_PULLDOWN', name: 'Lat pulldown' },
  { key: 'BICEP_CURL', name: 'Bicep curl' },
] as const;

export type ExerciseKey = (typeof EXERCISES)[number]['key'];
export const EXERCISE_KEYS = EXERCISES.map((e) => e.key) as [ExerciseKey, ...ExerciseKey[]];
const NAMES = new Map<string, string>(EXERCISES.map((e) => [e.key, e.name]));
export const exerciseName = (key: string): string => NAMES.get(key) ?? key;

export const MAX_EXERCISES_PER_WORKOUT = 20;
export const MAX_SETS_PER_EXERCISE = 20;
export const MAX_WEIGHT_KG = 1000;
export const MAX_REPS = 100;
export const MAX_WORKOUTS_PER_DAY = 10;
export const WORKOUT_MAX_DAYS_BACK = 365;

export const VOLUME_WEEKS = 8;
export const LEADERBOARD_SIZE = 100;
export const REVIEW_QUEUE_SIZE = 100;
export const PAGE_DEFAULT_LIMIT = 30;
export const PAGE_MAX_LIMIT = 100;
