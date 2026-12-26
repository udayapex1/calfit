/** The photo or clip between the camera and where it is sent. One at a time, kept only in memory. */
export interface Draft { uri: string; video: boolean; width: number; height: number }
export const draft: { current: Draft | null } = { current: null }

/** Videos are 15 seconds at most, in stories and Homies chats. */
export const MAX_CLIP_SECONDS = 15

/** Where the camera was opened from. Empty: choose after taking it. */
export type CameraTarget = 'story' | 'chat' | ''
