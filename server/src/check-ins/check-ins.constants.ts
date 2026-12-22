// Fixed values for check-ins and streaks.

// QR tokens: a new one every 60 seconds; the previous one is still accepted, so a token lives at most ~2 minutes.
export const QR_WINDOW_SECONDS = 60;
export const QR_ACCEPTED_PAST_WINDOWS = 1;
export const QR_MAX_TOKEN_LENGTH = 100;
export const QR_PAYLOAD_PREFIX = 'calfit://check-in';

// Location: the reported GPS accuracy must be this good or better, and the person within the gym's radius.
export const MAX_GPS_ACCURACY_M = 100;

// Owner actions, in IST calendar days.
export const VOID_WINDOW_DAYS = 7; // today and the 7 days before
export const ATTENDANCE_MAX_DAYS_BACK = 90;

// The rest-day rule lives in app_config so it can be tuned without a deploy.
export const REST_DAY_CONFIG_KEY = 'streak.rest_day';
export const DEFAULT_REST_DAY = { windowDays: 7, allowed: 1 } as const;

// One interactive transaction per streak change, run again on a lost race.
export const STREAK_TX_OPTIONS = { maxWait: 5_000, timeout: 15_000 };
export const STREAK_TX_ATTEMPTS = 3;

export const PAGE_DEFAULT_LIMIT = 50;
export const PAGE_MAX_LIMIT = 100;

// ---------------------------------------------------------------- the "streak ends today" reminder

// One tick every 15 minutes from 18:00 to 20:45 IST: late enough that most people have been, early enough to go.
// The first tick reaches everyone; later ones only matter when the server was down or asleep at 18:00.
export const STREAK_REMINDERS_CRON = '0 */15 18-20 * * *';
export const STREAK_REMINDER_FIRST_IST_HOUR = 18;
export const STREAK_REMINDER_LAST_IST_HOUR = 20;
export const STREAK_REMINDER_MIN_DAYS = 3; // a streak worth a message
export const STREAK_EMAIL_MIN_DAYS = 7; // a streak worth an email too
export const STREAK_REMINDER_MAX_DAYS_BACK = 60;
export const STREAK_REMINDER_BATCH = 200;
export const STREAK_REMINDER_LEASE_NAME = 'streak_reminder';
export const STREAK_REMINDER_LEASE_TTL_MS = 5 * 60_000; // renewed after each batch
