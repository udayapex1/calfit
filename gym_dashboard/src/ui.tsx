import type { UseQueryResult } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Inbox, Loader2, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useState, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { errorText } from './api'
import { initials } from './lib'
import { useToasts } from './toast'

export type Tone = 'lav' | 'sun' | 'sky' | 'rose' | 'lemon' | 'mint' | 'white' | 'ink' | 'danger' | 'app'
export const TONE: Record<Tone, string> = {
  lav: 'bg-lav', sun: 'bg-sun', sky: 'bg-sky', rose: 'bg-rose', lemon: 'bg-lemon', mint: 'bg-mint', white: 'bg-white border border-line/70', ink: 'bg-ink text-white', danger: 'bg-danger-wash text-danger', app: 'bg-app',
}

// ------------------------------------------------------------------ brand

/** The CALFIT mark: an open ring (the club) with one dot completing it (you). */
export function Mark({ size = 36, color = '#12121a', dot = '#9a7cf5' }: { size?: number; color?: string; dot?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M78.3 46.5A32 32 0 1 1 53.5 21.2" transform="rotate(4 50 52)" fill="none" stroke={color} strokeWidth="17" strokeLinecap="round" />
      <circle cx="76" cy="24" r="13" fill={dot} />
    </svg>
  )
}
export const Logo = ({ size = 22, color = '#12121a', dot }: { size?: number; color?: string; dot?: string }) => (
  <span className="inline-flex items-center gap-2" aria-label="CALFIT"><Mark size={size * 1.3} color={color} dot={dot} /><span className="font-extrabold leading-none" style={{ fontSize: size, color, letterSpacing: '-0.04em' }}>calfit</span></span>
)

// ------------------------------------------------------------------ building blocks

export const Card = ({ tone = 'white', className = '', children, ...p }: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) => (
  <div className={`rounded-[28px] p-5 ${TONE[tone]} ${className}`} {...p}>{children}</div>
)

const BTN = {
  ink: 'bg-ink text-white hover:bg-ink/85', light: 'bg-white text-ink border border-line hover:border-ink', soft: 'bg-ink/8 text-ink hover:bg-ink/14',
  lemon: 'bg-lemon text-ink hover:brightness-95', danger: 'bg-danger text-white hover:brightness-110', ghost: 'text-ink hover:bg-ink/8',
}
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BTN; sm?: boolean; busy?: boolean; icon?: LucideIcon }
export const Button = ({ variant = 'ink', sm, busy, icon: Icon, className = '', type = 'button', disabled, children, ...p }: ButtonProps) => (
  <button type={type} disabled={disabled || busy} aria-busy={busy || undefined}
    className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition active:scale-[.97] ${sm ? 'min-h-10 px-4 text-sm' : 'min-h-12 px-6'} ${BTN[variant]} ${className}`} {...p}>
    {busy ? <Loader2 size={sm ? 15 : 18} className="animate-spin" /> : Icon && <Icon size={sm ? 15 : 18} />}{children}
  </button>
)
export const IconButton = ({ icon: Icon, label, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) => (
  <button type="button" aria-label={label} title={label} className={`grid size-10 shrink-0 place-items-center rounded-full border border-line bg-white transition hover:border-ink ${className}`} {...p}><Icon size={17} /></button>
)

export const Tag = ({ children, tone, className = '' }: { children: ReactNode; tone?: Tone; className?: string }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${tone ? TONE[tone] : 'bg-ink/6'} ${className}`}>{children}</span>
)

export function Tabs<T extends string>({ items, value, onChange, label }: { items: readonly (T | readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar flex max-w-full gap-2 overflow-x-auto py-0.5">
      {items.map((item) => {
        const [v, text] = typeof item === 'string' ? [item, item] : item
        return <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
          className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold transition ${v === value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-mute hover:text-ink'}`}>{text}</button>
      })}
    </div>
  )
}

export const Head = ({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) => (
  <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0"><h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-mute">{sub}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
)
export const H2 = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold tracking-tight">{children}</h2>{action}</div>
)

export function Avatar({ name, url, size = 40 }: { name: string | null | undefined; url?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false)
  const colors = ['bg-lav', 'bg-sun', 'bg-sky', 'bg-rose', 'bg-mint', 'bg-lemon']
  const c = colors[[...(name ?? '?')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % colors.length]
  if (url && !broken) return <img src={url} alt="" width={size} height={size} onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-extrabold ${c}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name ?? null)}</span>
}

export function Stat({ value, label, tone = 'white', icon: Icon, hint, onClick }: { value: ReactNode; label: string; tone?: Tone; icon?: LucideIcon; hint?: ReactNode; onClick?: () => void }) {
  const body = <><p className="flex items-center gap-1.5 text-2xl font-extrabold tracking-tight tabular">{Icon && <Icon size={20} />}{value}</p><p className="text-sm opacity-75">{label}</p>{hint && <p className="mt-1 text-xs font-bold opacity-80">{hint}</p>}</>
  if (onClick) return <button type="button" onClick={onClick} className={`rounded-[24px] p-4 text-left transition hover:brightness-[.97] ${TONE[tone]}`}>{body}</button>
  return <div className={`rounded-[24px] p-4 ${TONE[tone]}`}>{body}</div>
}

// ------------------------------------------------------------------ forms

export const fieldClass = 'min-h-12 w-full rounded-2xl border border-line bg-white px-4 outline-none transition focus:border-ink disabled:bg-app disabled:text-mute'

interface FieldProps { label: string; error?: string; hint?: ReactNode; required?: boolean }
function Labelled({ id, label, error, hint, required, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-bold">{label}{required && <span className="text-danger"> *</span>}</label>
      {children}
      {(error || hint) && <p id={`${id}-note`} className={`text-sm ${error ? 'text-danger' : 'text-mute'}`} role={error ? 'alert' : undefined}>{error ?? hint}</p>}
    </div>
  )
}
export function Input({ label, error, hint, required, className = '', ...p }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return <Labelled id={id} label={label} error={error} hint={hint} required={required}><input id={id} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-note` : undefined} className={`${fieldClass} ${error ? '!border-danger' : ''} ${className}`} {...p} /></Labelled>
}
export function TextArea({ label, error, hint, required, className = '', ...p }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return <Labelled id={id} label={label} error={error} hint={hint} required={required}><textarea id={id} rows={4} aria-invalid={!!error || undefined} className={`${fieldClass} py-3 ${error ? '!border-danger' : ''} ${className}`} {...p} /></Labelled>
}
export function Select({ label, error, hint, required, className = '', children, ...p }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return <Labelled id={id} label={label} error={error} hint={hint} required={required}><select id={id} aria-invalid={!!error || undefined} className={`${fieldClass} ${className}`} {...p}>{children}</select></Labelled>
}
export const Toggle = ({ on, onChange, label, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 py-3 text-left">
    <span><span className="block font-bold">{label}</span>{hint && <span className="block text-sm text-mute">{hint}</span>}</span>
    <span className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition ${on ? 'justify-end bg-ink' : 'justify-start bg-line'}`}><motion.span layout className="size-5 rounded-full bg-white" /></span>
  </button>
)

// ------------------------------------------------------------------ dialogs

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', on)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', on); document.body.style.overflow = overflow }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()} initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }}
            className={`max-h-[90vh] w-full overflow-y-auto rounded-t-[32px] bg-app p-5 sm:rounded-[32px] ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full border border-line bg-white"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Confirm({ open, onClose, title, text, action, danger, busy, onConfirm }: { open: boolean; onClose: () => void; title: string; text: ReactNode; action: string; danger?: boolean; busy?: boolean; onConfirm: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="text-mute">{text}</div>
      <div className="mt-5 flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'ink'} busy={busy} onClick={onConfirm}>{action}</Button></div>
    </Modal>
  )
}

/** Asks for a reason (voids, reversals, waivers keep one for the record). */
export function ReasonModal({ open, onClose, title, text, action, busy, onConfirm }: { open: boolean; onClose: () => void; title: string; text: string; action: string; busy?: boolean; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  useEffect(() => { if (open) setReason('') }, [open])
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={(e) => { e.preventDefault(); if (reason.trim().length >= 3) onConfirm(reason.trim()) }} className="space-y-4">
        <p className="text-mute">{text}</p>
        <Input label="Reason" required autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} hint="Kept in the record. At least 3 characters." />
        <div className="flex justify-end gap-2"><Button variant="light" onClick={onClose}>Cancel</Button><Button type="submit" variant="danger" busy={busy} disabled={reason.trim().length < 3}>{action}</Button></div>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ states

export const Spinner = ({ label = 'Loading' }: { label?: string }) => <span role="status" className="inline-flex items-center gap-2 text-mute"><Loader2 size={18} className="animate-spin" />{label}</span>

export const Skeleton = ({ rows = 3, height = 64 }: { rows?: number; height?: number }) => (
  <div className="space-y-2" aria-busy="true" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="animate-pulse rounded-3xl bg-ink/6" style={{ height }} />)}</div>
)

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => unknown }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-danger-wash"><AlertTriangle size={20} /></span>
      <p className="max-w-md">{errorText(error)}</p>
      {onRetry && <Button sm onClick={() => void onRetry()}>Try again</Button>}
    </Card>
  )
}

export function Empty({ icon: Icon = Inbox, title, text, action, tone = 'sky' }: { icon?: LucideIcon; title: string; text?: ReactNode; action?: ReactNode; tone?: Tone }) {
  return (
    <Card className="flex flex-col items-center gap-2 py-10 text-center">
      <span className={`mb-1 grid size-14 place-items-center rounded-full ${TONE[tone]}`}><Icon size={24} /></span>
      <p className="text-lg font-extrabold">{title}</p>
      {text && <p className="max-w-md text-mute">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  )
}

export function Loaded<T>({ query, children, rows, height }: { query: Pick<UseQueryResult<T>, 'data' | 'error' | 'refetch' | 'isPending'>; children: (data: T) => ReactNode; rows?: number; height?: number }) {
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.error) return <ErrorBox error={query.error} onRetry={query.refetch} />
  return <Skeleton rows={rows} height={height} />
}

export function LoadMore({ list }: { list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown } }) {
  if (!list.hasNextPage) return null
  return <div className="mt-4 flex justify-center"><Button variant="light" sm busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>Load more</Button></div>
}

// ------------------------------------------------------------------ tables

export const Table = ({ children, label }: { children: ReactNode; label: string }) => (
  <div className="overflow-x-auto rounded-[28px] border border-line/70 bg-white">
    <table aria-label={label} className="w-full min-w-[640px] text-left text-sm">{children}</table>
  </div>
)
export const Th = ({ children, className = '' }: { children?: ReactNode; className?: string }) => <th scope="col" className={`border-b border-line/70 px-4 py-3 text-xs font-bold uppercase tracking-wide text-mute ${className}`}>{children}</th>
export const Td = ({ children, className = '' }: { children?: ReactNode; className?: string }) => <td className={`border-b border-line/50 px-4 py-3 align-middle ${className}`}>{children}</td>
export const Tr = ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
  <tr onClick={onClick} className={onClick ? 'cursor-pointer transition hover:bg-app' : ''}>{children}</tr>
)

// ------------------------------------------------------------------ toasts

export function Toasts() {
  const list = useToasts((s) => s.list)
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3">
      <AnimatePresence>{list.map((t) => (
        <motion.p key={t.id} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
          className={`max-w-lg rounded-full px-5 py-3 text-sm font-bold shadow-xl ${t.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-white'}`}>{t.text}</motion.p>
      ))}</AnimatePresence>
    </div>
  )
}
