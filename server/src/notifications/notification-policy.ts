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
  quietHours: true,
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
  quietHours: true,
} as const;

export const PUSH_SWITCH = { friends: 'pushFriends', gym: 'pushGym', fees: 'pushFees', reminders: 'pushReminders' } as const;
export const EMAIL_SWITCH = { friends: 'emailFriends', gym: 'emailGym', fees: 'emailFees', reminders: 'emailStreaks' } as const;

const QUIET_FROM = 22 * 60;
const QUIET_UNTIL = 8 * 60;
// With quiet hours on (the default), pushes at night wait in the notification list of the phone: no sound and no pop-up.
export function isQuiet(now: Date, on = true): boolean {
  if (!on) return false;
  const minutes = istMinutes(now);
  return minutes >= QUIET_FROM || minutes < QUIET_UNTIL;
}

// Who may push to a person. Gym notices count as from the gym; friend news, pokes and messages as from the person
// who caused them (data.userId). Everything still appears in the app; this only stops the push.
export type AlertMode = 'EVERYONE' | 'CHOSEN' | 'NONE';
export interface AlertPrefs { alertPeople: AlertMode; alertPeopleIds: string[]; alertGyms: AlertMode; alertGymIds: string[] }
export const ALERTS: AlertPrefs = { alertPeople: 'EVERYONE', alertPeopleIds: [], alertGyms: 'EVERYONE', alertGymIds: [] };
export const ALERTS_SELECT = { alertPeople: true, alertPeopleIds: true, alertGyms: true, alertGymIds: true } as const;
const allows = (mode: AlertMode, chosen: readonly string[], id: string) => mode === 'EVERYONE' || (mode === 'CHOSEN' && chosen.includes(id));
export function canAlert(prefs: AlertPrefs, item: { userId: string; type: NotificationType; gymId?: string; data?: Record<string, string> }): boolean {
  if (item.type === 'BROADCAST' && item.gymId) return allows(prefs.alertGyms, prefs.alertGymIds, item.gymId);
  const from = item.data?.userId;
  if (from && from !== item.userId && (categoryOf(item.type) === 'friends' || item.type === 'CIRCLE_POKE')) return allows(prefs.alertPeople, prefs.alertPeopleIds, from);
  return true;
}
