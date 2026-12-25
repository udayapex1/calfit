// Streaks together and friend challenges.
export const MAX_BUDDIES = 10; // streaks together a person keeps at once
export const CODE_TTL_HOURS = 24; // a 6-digit code to share in person
export const INVITE_TTL_DAYS = 7; // an invite sent to a friend
export const MAX_INVITES_PER_DAY = 20;
export const BUDDY_GAP_DAYS = 1; // days in a row without a shared check-in that a streak together survives
export const BUDDY_REMINDER_MIN_DAYS = 2; // a streak together worth an evening message
export const BUDDY_EMAIL_MIN_DAYS = 7; // and worth an email too
export const BUDDY_REMINDER_CRON = '0 0 19 * * *'; // 7 pm IST
export const BUDDY_REMINDER_LEASE = 'buddy_reminder';

export const CHALLENGE_DAYS = [3, 7, 14] as const;
export const MAX_OPEN_CHALLENGES = 5; // waiting for an answer or running, per person
export const CHALLENGE_ANSWER_DAYS = 3; // an unanswered challenge lapses after this
export const CHALLENGE_JOB_CRON = '0 5 * * * *'; // every hour
export const RECENT_CHALLENGE_DAYS = 30; // ended challenges still listed

export const MAX_CIRCLE_INVITES_PER_DAY = 30; // invites into my circle
export const MAX_CIRCLES_SHOWN = 20; // circles of others I am in, listed with mine
export const CIRCLE_LOOKBACK_DAYS = 400; // holidays looked up for a homie streak, at most
