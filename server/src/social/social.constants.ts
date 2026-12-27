// Following, the feed and cheers are for adults. This is fixed, unlike the guardian-consent rules.
export const SOCIAL_MIN_AGE = 18;

export const MAX_FOLLOWING = 1000;
export const PEOPLE_LIMIT = 30; // search results and suggestions: refine the search to see others
export const PAGE_DEFAULT_LIMIT = 20;
export const PAGE_MAX_LIMIT = 50;

// A workout logged for a day further back than this is history, not news.
export const RECORD_POST_MAX_DAYS_BACK = 7;

// A follow, like or request by the same person about the same thing is told once in this time.
export const REPEAT_NOTICE_HOURS = 24;

export const MAX_POSTS_PER_DAY = 20;
export const MAX_GYM_POSTS_PER_DAY = 5; // posts as the gym, per gym
export const MAX_COMMENTS_PER_DAY = 200;
export const MAX_CAPTION = 500;
export const MAX_COMMENT = 300;
// Several comments in a row on one post buzz the phone once in this time. All of them are listed in the app.
export const COMMENT_PUSH_MINUTES = 60;
export const LIKE_PUSH_MINUTES = 60;
// How often a friend's new records and badges are told, for each friend.
export const FRIEND_POST_HOURS = 20;

export const MAX_REPORTS_PER_DAY = 20;

// Fixed messages, so a cheer can never be used to send abuse.
export const CHEERS = {
  STRONG: 'Strong work! Keep it going.',
  FIRE: 'You are on fire. Keep that streak alive!',
  PROUD: 'Proud of you. See you at the gym!',
  MISS_YOU: 'We miss you at the gym. Come back soon!',
} as const;
export type CheerKind = keyof typeof CHEERS;
export const CHEER_KINDS = Object.keys(CHEERS) as [CheerKind, ...CheerKind[]];
