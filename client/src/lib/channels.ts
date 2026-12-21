/**
 * The notification channels of the Android app. Their ids are known to the server (notification-policy.ts), and the phone
 * shows nothing for a channel it does not have: never use an id on the server that an installed app may lack.
 * A channel keeps its importance for good once it exists, so a change needs a new id.
 */
export const CHANNELS = [
  { id: 'friends', name: 'Friends', description: 'Followers, likes, comments, cheers and new records of friends', loud: true },
  { id: 'gym', name: 'Gym', description: 'Notices, plans and join requests', loud: true },
  { id: 'fees', name: 'Fees', description: 'Fee reminders and receipts', loud: true },
  { id: 'reminders', name: 'Reminders', description: 'Your streak and badges', loud: true },
  { id: 'quiet', name: 'At night', description: 'News about friends from 10 pm to 8 am, without a sound', loud: false },
] as const
