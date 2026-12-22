/** Mark: an open ring (the club) with one dot completing it (you). */
export function Mark({ size = 36, color = '#12121a', dot = '#9a7cf5' }: { size?: number; color?: string; dot?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="ONE CLUB mark">
      <path d="M78.3 46.5A32 32 0 1 1 53.5 21.2" transform="rotate(4 50 52)" fill="none" stroke={color} strokeWidth="17" strokeLinecap="round" />
      <circle cx="76" cy="24" r="13" fill={dot} />
    </svg>
  )
}

export function Wordmark({ size = 28, color = '#12121a' }: { size?: number; color?: string }) {
  return <span className="whitespace-nowrap font-extrabold leading-none" style={{ fontSize: size, color, letterSpacing: '-0.045em' }}>one club</span>
}

export const Logo = ({ size = 26, color = '#12121a', dot }: { size?: number; color?: string; dot?: string }) => (
  <span className="inline-flex items-center gap-2"><Mark size={size * 1.25} color={color} dot={dot} /><Wordmark size={size} color={color} /></span>
)

export function Emblem({ size = 220, fg = '#12121a', bg = '#ffe24a' }: { size?: number; fg?: string; bg?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="ONE CLUB emblem">
      <circle cx="100" cy="100" r="98" fill={bg} />
      <circle cx="100" cy="100" r="92" fill="none" stroke={fg} strokeWidth="1.5" />
      <circle cx="100" cy="100" r="62" fill="none" stroke={fg} strokeWidth="1.5" />
      <path id="emb-top" d="M23 100a77 77 0 0 1 154 0" fill="none" />
      <path id="emb-bot" d="M14 100a86 86 0 0 0 172 0" fill="none" />
      <g fill={fg} fontFamily="Urbanist Variable, sans-serif" fontWeight="800" textAnchor="middle">
        <text fontSize="19" letterSpacing="5"><textPath href="#emb-top" startOffset="50%">ONE CLUB</textPath></text>
        <text fontSize="10" letterSpacing="2.5"><textPath href="#emb-bot" startOffset="50%">ONE COMMUNITY · ONE GOAL</textPath></text>
      </g>
      <circle cx="21" cy="100" r="3" fill={fg} /><circle cx="179" cy="100" r="3" fill={fg} />
      <g transform="translate(55 53) scale(.9)">
        <path d="M78.3 46.5A32 32 0 1 1 53.5 21.2" transform="rotate(4 50 52)" fill="none" stroke={fg} strokeWidth="17" strokeLinecap="round" />
        <circle cx="76" cy="24" r="13" fill={fg} />
      </g>
    </svg>
  )
}

export const AppIcon = ({ size = 160, bg = '#b7a0fb', fg = '#12121a', dot = '#ffffff' }: { size?: number; bg?: string; fg?: string; dot?: string }) => (
  <span className="grid place-items-center" style={{ width: size, height: size, background: bg, borderRadius: size * 0.23 }}><Mark size={size * 0.72} color={fg} dot={dot} /></span>
)
