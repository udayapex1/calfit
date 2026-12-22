import { useId } from 'react'
import { byId } from '../data'

/** Illustrated avatar, so the demo needs no stock photos. */
export function Avatar({ id, size = 40, ring }: { id: string; size?: number; ring?: boolean }) {
  const { look: [bg, skin, hair, style], name } = byId(id)
  const clip = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={name} className={'shrink-0 rounded-full ' + (ring ? 'ring-2 ring-white' : '')}>
      <clipPath id={clip}><circle cx="32" cy="32" r="32" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="64" height="64" fill={bg} />
        {style === 1 && <path d="M13 34c0-30 38-30 38 0v22H13z" fill={hair} />}
        {style === 2 && <circle cx="32" cy="24" r="19" fill={hair} />}
        {style === 3 && <circle cx="32" cy="9" r="8" fill={hair} />}
        <path d="M10 66c2-18 42-18 44 0z" fill="#12121a" />
        <rect x="27" y="38" width="10" height="11" rx="4" fill={skin} />
        <circle cx="32" cy="29" r="13" fill={skin} />
        {style === 0 && <path d="M19 28c-2-20 28-20 26 0-3-7-6-8-13-8s-10 1-13 8z" fill={hair} />}
        {(style === 1 || style === 3) && <path d="M19 27c1-17 25-17 26 0-9 0-17-3-20-8-1 4-3 7-6 8z" fill={hair} />}
        {style === 4 && <path d="M19 26c0-18 30-16 26 2-2-8-4-7-9-9-6 3-12 1-17 7z" fill={hair} />}
        <circle cx="27" cy="30" r="1.7" fill="#12121a" /><circle cx="37" cy="30" r="1.7" fill="#12121a" />
        <path d="M28 35q4 3 8 0" stroke="#12121a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  )
}

export const Faces = ({ ids, more, size = 32 }: { ids: string[]; more?: number; size?: number }) => (
  <div className="flex items-center -space-x-2">
    {ids.map((i) => <Avatar key={i} id={i} size={size} ring />)}
    {more ? <span className="grid place-items-center rounded-full bg-ink/60 text-xs font-bold text-white ring-2 ring-white" style={{ width: size, height: size }}>+{more}</span> : null}
  </div>
)

const PAINT: Record<string, [string, string, string]> = {
  orange: ['#ffd27a', '#ff9d1c', '#b85a00'], slate: ['#8b95a1', '#4a535e', '#1f242b'], mauve: ['#e6d8e4', '#a890a6', '#5f4b60'],
  stone: ['#c4bbb4', '#7d726c', '#3f3734'], yellow: ['#fff6a0', '#ffd91f', '#b48e00'], cream: ['#fff1e6', '#f2c9ac', '#b98564'],
  teal: ['#a5cfc4', '#4f857b', '#234942'], violet: ['#ded3ff', '#9a7cf5', '#4f33b0'], pink: ['#ffd9fa', '#ff8aee', '#b23aa2'],
}

export type Kind = 'ring' | 'ball' | 'block' | 'bell' | 'dumbbell' | 'bowl'
/** Soft-shaded 3D shape drawn in SVG. */
export function Shape({ kind, color, size, className = '', rotate = 0 }: { kind: Kind; color: keyof typeof PAINT; size: number; className?: string; rotate?: number }) {
  const id = useId()
  const [hi, mid, lo] = PAINT[color]
  const fill = `url(#${id})`
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={'drop-shadow-[0_12px_14px_rgba(18,18,26,0.22)] ' + className} style={{ rotate: `${rotate}deg` }}>
      <defs>
        <radialGradient id={id} cx="34%" cy="28%" r="80%"><stop offset="0" stopColor={hi} /><stop offset=".55" stopColor={mid} /><stop offset="1" stopColor={lo} /></radialGradient>
      </defs>
      {kind === 'ball' && <circle cx="50" cy="50" r="46" fill={fill} />}
      {kind === 'ring' && <><path fill={fill} fillRule="evenodd" d="M50 4a46 46 0 1 1 0 92 46 46 0 1 1 0-92zm0 28a18 18 0 1 0 0 36 18 18 0 1 0 0-36z" /><circle cx="50" cy="50" r="18" fill="none" stroke={lo} strokeOpacity=".5" strokeWidth="5" /></>}
      {kind === 'block' && <rect x="6" y="10" width="88" height="80" rx="30" fill={fill} />}
      {kind === 'bowl' && <><circle cx="50" cy="50" r="44" fill={fill} /><ellipse cx="50" cy="34" rx="34" ry="20" fill={lo} opacity=".35" /><ellipse cx="50" cy="38" rx="30" ry="15" fill={hi} /></>}
      {kind === 'bell' && <><path d="M32 40C26 8 74 8 68 40" fill="none" stroke={fill} strokeWidth="13" strokeLinecap="round" /><circle cx="50" cy="64" r="33" fill={fill} /></>}
      {kind === 'dumbbell' && <g fill={fill}><rect x="26" y="43" width="48" height="14" rx="7" /><rect x="8" y="24" width="22" height="52" rx="11" /><rect x="70" y="24" width="22" height="52" rx="11" /></g>}
    </svg>
  )
}

/** The stacked cluster used on the daily-challenge card and posters. */
export const Cluster = ({ scale = 1 }: { scale?: number }) => (
  <div aria-hidden="true" className="relative shrink-0" style={{ width: 190 * scale, height: 190 * scale }}>
    {([['ring', 'slate', 92, 4, 46, -18], ['ring', 'orange', 88, 70, 0, 14], ['block', 'mauve', 104, 80, 56, 8], ['ring', 'yellow', 64, 22, 116, -8], ['block', 'stone', 90, 62, 100, 18]] as const).map(([k, c, s, x, y, r], i) => (
      <div key={i} className="absolute" style={{ left: x * scale, top: y * scale }}><Shape kind={k} color={c} size={s * scale} rotate={r} /></div>
    ))}
  </div>
)

/** Artwork used in feed posts that have no uploaded photo. */
export const PostArt = ({ n }: { n: number }) => {
  const set = [
    { bg: 'bg-sun', items: [['bell', 'slate', 130], ['ball', 'cream', 70], ['ring', 'yellow', 90]] },
    { bg: 'bg-lav', items: [['dumbbell', 'slate', 170], ['ball', 'pink', 60], ['block', 'cream', 80]] },
    { bg: 'bg-sky', items: [['bowl', 'cream', 130], ['ball', 'teal', 70], ['ring', 'violet', 80]] },
    { bg: 'bg-rose', items: [['ring', 'orange', 130], ['dumbbell', 'violet', 110], ['ball', 'yellow', 50]] },
  ][n % 4] as { bg: string; items: [Kind, string, number][] }
  return (
    <div className={`${set.bg} flex h-56 items-center justify-center gap-2 overflow-hidden rounded-3xl`}>
      {set.items.map(([k, c, s], i) => <Shape key={i} kind={k} color={c} size={s} rotate={[-12, 8, 20][i]} />)}
    </div>
  )
}
