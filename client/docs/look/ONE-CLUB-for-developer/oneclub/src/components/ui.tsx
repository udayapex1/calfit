import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import type { Tone } from '../data'

export const TONE: Record<Tone, string> = {
  lav: 'bg-lav', sun: 'bg-sun', sky: 'bg-sky', rose: 'bg-rose', lemon: 'bg-lemon', mint: 'bg-mint', white: 'bg-white border border-line/70', ink: 'bg-ink text-white',
}

export const Card = ({ tone = 'white', className = '', children, ...p }: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) => (
  <div className={`rounded-[28px] p-5 ${TONE[tone]} ${className}`} {...p}>{children}</div>
)

const BTN = { ink: 'bg-ink text-white hover:bg-ink/85', light: 'bg-white text-ink border border-line hover:border-ink', soft: 'bg-ink/8 text-ink hover:bg-ink/14', lemon: 'bg-lemon text-ink hover:brightness-95' }
export const Button = ({ variant = 'ink', sm, className = '', type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BTN; sm?: boolean }) => (
  <button type={type} className={`inline-flex items-center justify-center gap-2 rounded-full font-bold transition active:scale-[.97] ${sm ? 'min-h-10 px-4 text-sm' : 'min-h-12 px-6'} ${BTN[variant]} ${className}`} {...p} />
)

export const Tag = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${className.includes('bg-') ? '' : 'bg-white/55'} ${className}`}>{children}</span>
)

export function Tabs<T extends string>({ items, value, onChange, label }: { items: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar flex max-w-full gap-2 overflow-x-auto py-0.5">
      {items.map((t) => (
        <button key={t} type="button" aria-pressed={t === value} onClick={() => onChange(t)}
          className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold transition ${t === value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-mute hover:text-ink'}`}>{t}</button>
      ))}
    </div>
  )
}

export const Bar = ({ value, className = 'bg-ink', track = 'bg-ink/10' }: { value: number; className?: string; track?: string }) => (
  <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className={`h-2.5 overflow-hidden rounded-full ${track}`}>
    <motion.div className={`h-full rounded-full ${className}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value)}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
  </div>
)

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }}
            className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-app p-5 sm:rounded-[32px]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold">{title}</h2>
              <button type="button" autoFocus onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full border border-line bg-white"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export const Head = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-mute">{sub}</p>}</div>
    {children}
  </header>
)

export const H2 = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold tracking-tight">{children}</h2>{action}</div>
)

export const More = ({ href, children = 'See all' }: { href: string; children?: ReactNode }) => (
  <a href={'#' + href} className="text-sm font-bold text-mute underline-offset-4 hover:text-ink hover:underline">{children}</a>
)

export const Toggle = ({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 py-3 text-left">
    <span><span className="block font-bold">{label}</span>{hint && <span className="block text-sm text-mute">{hint}</span>}</span>
    <span className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition ${on ? 'justify-end bg-ink' : 'justify-start bg-line'}`}><motion.span layout className="size-5 rounded-full bg-white" /></span>
  </button>
)

export const field = 'min-h-12 w-full rounded-2xl border border-line bg-white px-4 outline-none focus:border-ink'
