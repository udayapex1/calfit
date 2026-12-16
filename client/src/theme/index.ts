import { Platform, type TextStyle } from 'react-native'

/** Every colour of the app. From the CALFIT design reference; `danger` is the only addition. */
export const color = {
  ink: '#12121A',
  app: '#F5F5F3',
  page: '#E4DCFB',
  white: '#FFFFFF',
  lav: '#B7A0FB',
  sun: '#FFBD59',
  sky: '#A9CAFF',
  rose: '#FFA8F5',
  lemon: '#FFE24A',
  mint: '#B5EBC3',
  violet: '#9A7CF5',
  focus: '#6B4CE6',
  /** Secondary text on white and on the app background. On pastels use `inkSoft`. */
  mute: '#66666F',
  inkSoft: 'rgba(18,18,26,0.74)',
  line: '#DDDDE3',
  inkWash: 'rgba(18,18,26,0.08)',
  scrim: 'rgba(18,18,26,0.5)',
  // On Ink surfaces:
  onInk: '#FFFFFF',
  onInkSoft: 'rgba(255,255,255,0.75)',
  onInkCard: 'rgba(255,255,255,0.1)',
  onInkTrack: 'rgba(255,255,255,0.15)',
  danger: '#B3261E',
  dangerWash: '#FFE1DE',
} as const

export type Tone = 'white' | 'ink' | 'lav' | 'sun' | 'sky' | 'rose' | 'lemon' | 'mint' | 'app' | 'danger'
export const toneColor: Record<Tone, string> = {
  white: color.white, ink: color.ink, lav: color.lav, sun: color.sun, sky: color.sky, rose: color.rose, lemon: color.lemon, mint: color.mint, app: color.app, danger: color.dangerWash,
}

export const radius = { field: 18, card: 24, section: 36, pill: 999 } as const
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 } as const
export const MAX_WIDTH = 620
export const TAB_BAR_HEIGHT = 68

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
  default: { boxShadow: '0 12px 28px rgba(18,18,26,0.22)' },
})
