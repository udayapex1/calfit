import { istMinutes } from '../common/ist-clock.js';
import type { NotificationType } from '../generated/prisma/client.js';

// The switches a person sees, and the notification channels of the Android app (client/src/lib/channels.ts).
export type Category = 'friends' | 'gym' | 'fees' | 'reminders';

const CATEGORY: Partial<Record<NotificationType, Category>> = {
  FOLLOW: 'friends',
  FOLLOW_REQUEST: 'friends',
  LIKE: 'friends',
  COMMENT: 'friends',
  CHEER: 'friends',
  FRIEND_POST: 'friends',
  FEE_REMINDER: 'fees',
  PAYMENT_RECEIVED: 'fees',
  STREAK_REMINDER: 'reminders',
  BADGE_EARNED: 'reminders',
  BUDDY_INVITE: 'friends',
  BUDDY_UPDATE: 'friends',
  BUDDY_REMINDER: 'reminders',
  CHALLENGE_INVITE: 'friends',
  CHALLENGE_UPDATE: 'friends',
  CIRCLE_INVITE: 'friends',
  CIRCLE_UPDATE: 'friends',
  CIRCLE_POKE: 'reminders',
  MESSAGE: 'friends',
};
export const categoryOf = (type: NotificationType): Category => CATEGORY[type] ?? 'gym';

export const SETTINGS = {
  pushFriends: true,
  pushGym: true,
  pushFees: true,
  pushReminders: true,
  emailFees: true,
  emailGym: true,
  emailFriends: true,
  emailStreaks: true,
};
export type Settings = typeof SETTINGS;
export const SETTINGS_SELECT = {
  pushFriends: true,
  pushGym: true,
  pushFees: true,
  pushReminders: true,
  emailFees: true,
  emailGym: true,
  emailFriends: true,
  emailStreaks: true,
} as const;

export const PUSH_SWITCH = { friends: 'pushFriends', gym: 'pushGym', fees: 'pushFees', reminders: 'pushReminders' } as const;
export const EMAIL_SWITCH = { friends: 'emailFriends', gym: 'emailGym', fees: 'emailFees', reminders: 'emailStreaks' } as const;

const QUIET_FROM = 22 * 60;
const QUIET_UNTIL = 8 * 60;
// At night, news about friends waits in the notification list of the phone: no sound and no pop-up.
export function isQuiet(category: Category, now: Date): boolean {
  if (category !== 'friends') return false;
  const minutes = istMinutes(now);
  return minutes >= QUIET_FROM || minutes < QUIET_UNTIL;
}
