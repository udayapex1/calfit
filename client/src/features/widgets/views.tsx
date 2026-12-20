import { FlexWidget, OverlapWidget, SvgWidget, TextWidget, type ColorProp, type WidgetInfo } from 'react-native-android-widget'

import { weekday } from '@/lib/dates'
import type { DayState } from '@/lib/streak'
import type { GymView, WidgetView } from '@/lib/widget'
import { color, font } from '@/theme'

// Android draws these as pictures: no hooks, no animation, and only the parts this library offers.
// This file loads the native module, so import it only where `index.ts` has checked that it is there.

type Size = Pick<WidgetInfo, 'width' | 'height'>
interface Props { view: WidgetView; size: Size }

const SOFT: ColorProp = '#3A3550'
const open = (path: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `calfit://${path}` } }) as const
/** Home screens give very different sizes. Everything is drawn for one size and scaled to fit. */
const scale = ({ width, height }: Size, w: number, h: number) => Math.max(0.55, Math.min(1.3, width / w, height / h))
const svg = (box: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="-0.5 -0.5 ${box + 1} ${box + 1}">${body}</svg>`
const line = (d: string, stroke: string, width: number) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`

const CHECK = 'M28 14L17 25L12 20'
const MOON = 'M27.8 21A8.4 8.4 0 1 1 19 12.2A6.6 6.6 0 0 0 27.8 21Z'
const DAY: Record<DayState, string> = {
  DONE: `<circle cx="20" cy="20" r="20" fill="${color.ink}"/>${line(CHECK, color.white, 3.4)}`,
  REST: `<circle cx="20" cy="20" r="20" fill="#DDD3FD"/>${line(MOON, color.ink, 2.4)}`,
  HOLIDAY: `<circle cx="20" cy="20" r="20" fill="#DDD3FD"/>`,
  MISSED: `<circle cx="20" cy="20" r="19" fill="none" stroke="#8F78D6" stroke-width="2"/>${line('M14 20H26', color.ink, 2.6)}`,
  BEFORE: `<circle cx="20" cy="20" r="19" fill="none" stroke="#8F78D6" stroke-width="2"/>`,
  TODAY: `<circle cx="20" cy="20" r="18.5" fill="none" stroke="${color.ink}" stroke-width="3"/>`,
}

/** 4 x 2: the count, what to do next and the last 7 days. */
export function StreakWidget({ view, size }: Props) {
  const k = scale(size, 320, 160)
  return (
    <FlexWidget {...open('streak')} accessibilityLabel={`CALFIT. ${view.count ?? 'Unknown'} day streak. ${view.line}`} style={{ width: 'match_parent', height: 'match_parent', backgroundColor: color.lav, borderRadius: 28, paddingHorizontal: 18 * k, paddingVertical: 12 * k, justifyContent: 'space-between' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <TextWidget text={String(view.count ?? '?')} allowFontScaling={false} maxLines={1} style={{ fontSize: 56 * k, fontFamily: font.extra, color: color.ink, marginRight: 12 * k }} />
        <FlexWidget style={{ flex: 1, width: 0 }}>
          <TextWidget text="day streak" allowFontScaling={false} maxLines={1} style={{ fontSize: 18 * k, fontFamily: font.bold, color: color.ink }} />
          <TextWidget text={view.line} allowFontScaling={false} maxLines={2} truncate="END" style={{ fontSize: 13.5 * k, fontFamily: font.medium, color: SOFT }} />
        </FlexWidget>
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        {view.week.map(({ date, state }) => (
          <FlexWidget key={date} style={{ alignItems: 'center' }}>
            <TextWidget text={weekday(date).slice(0, 1)} allowFontScaling={false} style={{ fontSize: 12 * k, fontFamily: font.bold, color: color.ink, marginBottom: 2 * k }} />
            <SvgWidget svg={svg(40, DAY[state])} style={{ width: 34 * k, height: 34 * k }} />
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  )
}

/** 2 x 2: opens the scanner, and shows when today is done. */
export function CheckInWidget({ view, size }: Props) {
  const k = scale(size, 150, 150)
  const fg = view.done ? color.ink : color.white
  const icon = view.done
    ? `<circle cx="20" cy="20" r="20" fill="${color.white}"/>${line(CHECK, color.ink, 3.2)}`
    : `<circle cx="20" cy="20" r="20" fill="${color.lemon}"/>${line('M11 15V13A2 2 0 0 1 13 11H15M25 11H27A2 2 0 0 1 29 13V15M29 25V27A2 2 0 0 1 27 29H25M15 29H13A2 2 0 0 1 11 27V25M15 20H25', color.ink, 2.4)}`
  return (
    <FlexWidget {...open(view.done ? 'streak' : 'check-in')} accessibilityLabel={view.done ? 'CALFIT. Checked in today' : 'CALFIT. Check in'} style={{ width: 'match_parent', height: 'match_parent', backgroundColor: view.done ? color.mint : color.ink, borderRadius: 28, padding: 16 * k, justifyContent: 'space-between' }}>
      <SvgWidget svg={svg(40, icon)} style={{ width: 58 * k, height: 58 * k }} />
      <FlexWidget>
        <TextWidget text={view.done ? 'Checked in' : 'Check in'} allowFontScaling={false} maxLines={1} style={{ fontSize: 21 * k, fontFamily: font.extra, color: fg }} />
        <TextWidget text={view.done ? 'Done for today' : 'Tap to scan'} allowFontScaling={false} maxLines={1} style={{ fontSize: 13 * k, fontFamily: font.medium, color: view.done ? SOFT : '#D5D5DC' }} />
      </FlexWidget>
    </FlexWidget>
  )
}

const R = 40
const spot = (share: number) => { const a = (share * 360 - 90) * (Math.PI / 180); return [50 + R * Math.cos(a), 50 + R * Math.sin(a)].map((n) => n.toFixed(2)) as [string, string] }
/** The ring of the logo, with its dot at the end, filled up to `share`. */
function ring(share: number) {
  const s = Math.min(share, 0.999)
  const [x, y] = spot(s)
  const arc = s > 0 ? line(`M50 ${50 - R}A${R} ${R} 0 ${s > 0.5 ? 1 : 0} 1 ${x} ${y}`, color.ink, 14) : ''
  return svg(100, `<circle cx="50" cy="50" r="${R}" fill="none" stroke="#E9E4F8" stroke-width="14"/>${arc}<circle cx="${x}" cy="${y}" r="9.5" fill="${color.violet}" stroke="${color.white}" stroke-width="2.5"/>`)
}

/** 2 x 2: how far the next badge is. */
export function BadgeWidget({ view, size }: Props) {
  const k = scale(size, 150, 150)
  const box = 98 * k
  return (
    <FlexWidget {...open('streak')} accessibilityLabel={`CALFIT. ${view.count ?? 'Unknown'} day streak. ${view.badge.line}`} style={{ width: 'match_parent', height: 'match_parent', backgroundColor: color.white, borderRadius: 28, padding: 10 * k, alignItems: 'center', justifyContent: 'center' }}>
      <OverlapWidget style={{ width: box, height: box }}>
        <SvgWidget svg={ring(view.badge.share)} style={{ width: box, height: box }} />
        <FlexWidget style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
          <TextWidget text={String(view.count ?? '?')} allowFontScaling={false} maxLines={1} style={{ fontSize: 27 * k, fontFamily: font.extra, color: color.ink }} />
        </FlexWidget>
      </OverlapWidget>
      <TextWidget text={view.badge.line} allowFontScaling={false} maxLines={1} style={{ fontSize: 12.5 * k, fontFamily: font.bold, color: color.ink, marginTop: 6 * k }} />
    </FlexWidget>
  )
}

/** 4 x 2, for owners: check-ins today and the last 7 days. Opens the app, which starts on the gym in use. */
export function GymTodayWidget({ view, size }: { view: GymView; size: Size }) {
  const k = scale(size, 320, 160)
  const most = Math.max(1, ...view.days.map((d) => d.count ?? 0))
  const full = 84 * k
  return (
    <FlexWidget clickAction="OPEN_APP" accessibilityLabel={`CALFIT. ${view.title}. ${view.count ?? 'Unknown'} ${view.line} ${view.note}`} style={{ width: 'match_parent', height: 'match_parent', backgroundColor: color.white, borderRadius: 28, paddingHorizontal: 18 * k, paddingVertical: 14 * k, flexDirection: 'row', alignItems: 'center' }}>
      <FlexWidget style={{ flex: 1, width: 0, marginRight: 10 * k }}>
        <TextWidget text={view.title} allowFontScaling={false} maxLines={1} truncate="END" style={{ fontSize: 14 * k, fontFamily: font.bold, color: color.ink }} />
        <TextWidget text={String(view.count ?? '?')} allowFontScaling={false} maxLines={1} style={{ fontSize: 54 * k, fontFamily: font.extra, color: color.ink }} />
        <TextWidget text={view.line} allowFontScaling={false} maxLines={1} truncate="END" style={{ fontSize: 13 * k, fontFamily: font.medium, color: SOFT }} />
        <TextWidget text={view.note} allowFontScaling={false} maxLines={1} truncate="END" style={{ fontSize: 12 * k, fontFamily: font.medium, color: SOFT }} />
      </FlexWidget>
      <FlexWidget style={{ height: full + 22 * k, flexDirection: 'row', alignItems: 'flex-end' }}>
        {view.days.map(({ date, count }, i) => (
          <FlexWidget key={date} style={{ alignItems: 'center', marginLeft: 6 * k }}>
            <FlexWidget style={{ width: 17 * k, height: count === null ? 4 * k : Math.max(4 * k, (full * count) / most), borderRadius: Math.min(6 * k, 6), backgroundColor: count === null ? '#E9E4F8' : i === 6 ? color.ink : '#CDBDFC' }} />
            <TextWidget text={weekday(date).slice(0, 1)} allowFontScaling={false} style={{ fontSize: 11.5 * k, fontFamily: font.bold, color: color.ink, marginTop: 4 * k }} />
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  )
}
