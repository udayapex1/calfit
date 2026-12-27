import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/**
 * The accent colour a person picks in Settings › Appearance. Every accent is the same seven tones, so swapping the set
 * recolours the whole app: `lav` the main fill, `pale` and `soft` lighter fills, `acc` and `focus` text and icons on
 * light surfaces (4.5:1 on white), `violet` the mid tone of charts and the streak mark, `page` the opening screen.
 * Ink, off-white and the status colours (sun, sky, rose, lemon, mint, danger) never change.
 */
type Hex = `#${string}`
export type Accent = { name: string; lav: Hex; pale: Hex; soft: Hex; acc: Hex; violet: Hex; focus: Hex; page: Hex }

export const ACCENTS = {
  lavender: { name: 'Lavender', lav: '#B7A0FB', pale: '#D9CCFD', soft: '#F0EBF8', acc: '#6A48DD', violet: '#9A7CF5', focus: '#6A48DD', page: '#F0EBF8' },
  ocean: { name: 'Ocean', lav: '#9EC5FF', pale: '#CFE2FF', soft: '#EAF2FF', acc: '#2F5FD0', violet: '#6EA2F5', focus: '#2F5FD0', page: '#EAF2FF' },
  mint: { name: 'Mint', lav: '#8EDDB0', pale: '#C9F0D8', soft: '#E9F8EF', acc: '#1E7A4C', violet: '#4FC285', focus: '#1E7A4C', page: '#E9F8EF' },
  peach: { name: 'Peach', lav: '#FFB38A', pale: '#FFD8C2', soft: '#FFF0E7', acc: '#B4501B', violet: '#F58A55', focus: '#B4501B', page: '#FFF0E7' },
  bubblegum: { name: 'Bubblegum', lav: '#FF9FD6', pale: '#FFD0EA', soft: '#FFEEF7', acc: '#B0306F', violet: '#F06DB8', focus: '#B0306F', page: '#FFEEF7' },
  volt: { name: 'Volt', lav: '#D9F26B', pale: '#EDF8B5', soft: '#F6FBDF', acc: '#5B6E00', violet: '#B5D334', focus: '#5B6E00', page: '#F6FBDF' },
} as const satisfies Record<string, Accent>

export type AccentId = keyof typeof ACCENTS
export const DEFAULT_ACCENT: AccentId = 'lavender'
export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[]

const KEY = 'calfit.accent'
const web = Platform.OS === 'web'
const isAccent = (v: string | null | undefined): v is AccentId => !!v && v in ACCENTS

/** Read before the first screen draws, so the app never opens in the wrong colour. Read once; `saveAccent` keeps it. */
let known: AccentId | undefined
export const savedAccent = (): AccentId => (known ??= readAccent())
function readAccent(): AccentId {
  try {
    const v = web ? globalThis.localStorage?.getItem(KEY) : SecureStore.getItem(KEY)
    return isAccent(v) ? v : DEFAULT_ACCENT
  } catch {
    return DEFAULT_ACCENT
  }
}

export function saveAccent(id: AccentId): void {
  known = id
  try {
    if (web) globalThis.localStorage?.setItem(KEY, id)
    else SecureStore.setItem(KEY, id)
  } catch {
    // Not saved: the colour still changes until the app closes.
  }
}

/** The accent's tones without its name, for spreading into `color`. */
export const tonesOf = (id: AccentId): Omit<Accent, 'name'> => {
  const { name: _name, ...tones } = ACCENTS[id]
  return tones
}
