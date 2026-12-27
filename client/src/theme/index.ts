import { Platform, type TextStyle } from 'react-native'

import { savedAccent, tonesOf } from './accent'

/**
 * Every colour of the app. The accent tones (lav, pale, soft, acc, violet, focus, page) are the person's choice from
 * Settings › Appearance, read before the first screen draws; lavender unless they chose another. `setAccent` swaps
 * them in place and redraws the app. Everything else, the pastels for status included, never changes.
 */
export const color = {
  ink: '#1B1826',
  app: '#FBF9F5',
  white: '#FFFFFF',
  /** Accent tones. `lav`: the main fill. `pale`: avatars without a photo, pills, the PR tile. `soft`: quiet buttons,
   * fields, the segmented control. `acc`: text and icons on light surfaces, as `lav` is too light for text. */
  ...tonesOf(savedAccent()),
  sun: '#FFBD59',
  sky: '#A9CAFF',
  rose: '#FFA8F5',
  lemon: '#FFE24A',
  mint: '#B5EBC3',
  /** Secondary text on white and on the app background. On pastels use `inkSoft`. */
  mute: '#6B6678',
  /** Secondary text on Ink. */
  onInkMute: '#A9A2BC',
  inkSoft: 'rgba(27,24,38,0.74)',
  line: '#ECE7EF',
  inkWash: 'rgba(27,24,38,0.07)',
  scrim: 'rgba(27,24,38,0.5)',
  // On Ink surfaces:
  onInk: '#FBF9F5',
  onInkSoft: 'rgba(251,249,245,0.75)',
  onInkCard: 'rgba(255,255,255,0.1)',
  onInkTrack: 'rgba(255,255,255,0.15)',
  danger: '#C23B31',
  /** The unread dot. */
  alert: '#E5372B',
  dangerWash: '#FFE1DE',
} as const

export type Tone = 'white' | 'ink' | 'lav' | 'sun' | 'sky' | 'rose' | 'lemon' | 'mint' | 'app' | 'danger'
export const toneColor: Record<Tone, string> = {
  white: color.white, ink: color.ink, get lav() { return color.lav }, sun: color.sun, sky: color.sky, rose: color.rose, lemon: color.lemon, mint: color.mint, app: color.app, danger: color.dangerWash,
}

export const radius = { field: 18, card: 24, section: 36, pill: 999 } as const
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 } as const
export const MAX_WIDTH = 620
export const TAB_BAR_HEIGHT = 68
/** The member dock: the bar plus the centre button that rises above it. */
export const DOCK_HEIGHT = 60

export const font = { medium: 'Urbanist_500Medium', bold: 'Urbanist_700Bold', extra: 'Urbanist_800ExtraBold' } as const

const head = (fontSize: number, lineHeight: number, tracking: number): TextStyle => ({ fontFamily: font.extra, fontSize, lineHeight, letterSpacing: fontSize * tracking })
export const type = {
  hero: head(48, 48, -0.045),
  display: head(38, 40, -0.035),
  title: head(28, 32, -0.025),
  heading: head(21, 26, -0.02),
  body: { fontFamily: font.medium, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: font.bold, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: font.bold, fontSize: 14, lineHeight: 19 },
  tiny: { fontFamily: font.bold, fontSize: 12, lineHeight: 16 },
} satisfies Record<string, TextStyle>

/** Only floating things (toasts, sheets, the tab bar) have a shadow. */
export const floating = Platform.select({
  ios: { shadowColor: color.ink, shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
  android: { elevation: 10 },
  default: { boxShadow: '0 12px 28px rgba(27,24,38,0.22)' },
})
