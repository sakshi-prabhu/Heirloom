import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import type { Profile, Rung } from '../data/mock'

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

// ── Buttons: min 48px tall so they are easy to hit with floury fingers ──
type Variant = 'primary' | 'secondary' | 'ghost'
const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold min-h-12 px-5 text-base transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none'
const btnVariant: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary border-2 border-primary-edge hover:brightness-105 active:brightness-95',
  secondary: 'bg-surface text-ink border-2 border-line hover:border-link',
  ghost: 'text-link hover:bg-primary-soft',
}

export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={cx(btnBase, btnVariant[variant], className)} {...p} />
}

export function ButtonLink({ variant = 'primary', className, ...p }: LinkProps & { variant?: Variant }) {
  return <Link className={cx(btnBase, btnVariant[variant], className)} {...p} />
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  // If the caller passes its own bg-*, don't also add bg-surface (two bg classes = unpredictable winner)
  const hasBg = /(^|\s)bg-/.test(className ?? '')
  return <div className={cx(!hasBg && 'bg-surface', 'rounded-3xl border border-line shadow-card', className)}>{children}</div>
}

// ── Avatar: initials in Devanagari, coloured per elder ──
const tintCls: Record<Profile['tint'], string> = {
  primary: 'bg-primary-soft text-link',
  leaf: 'bg-leaf-soft text-leaf',
  indigo: 'bg-indigo-soft text-indigo',
  gold: 'bg-gold-soft text-gold',
}
export function Avatar({ profile, size = 'md' }: { profile: Profile; size?: 'md' | 'lg' | 'xl' }) {
  const s = { md: 'size-14 text-xl', lg: 'size-20 text-3xl', xl: 'size-28 text-5xl' }[size]
  return (
    <div aria-hidden className={cx('rounded-full grid place-items-center font-bold shrink-0', s, tintCls[profile.tint])}>
      {profile.initials}
    </div>
  )
}

// ── Pills ──
type Tone = 'leaf' | 'gold' | 'rose' | 'indigo' | 'neutral' | 'primary'
const toneCls: Record<Tone, string> = {
  leaf: 'bg-leaf-soft text-leaf',
  gold: 'bg-gold-soft text-gold',
  rose: 'bg-rose-soft text-rose',
  indigo: 'bg-indigo-soft text-indigo',
  neutral: 'bg-sunk text-muted',
  primary: 'bg-primary-soft text-link',
}
export function Pill({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold', toneCls[tone], className)}>
      {children}
    </span>
  )
}

export const rungMeta: Record<Rung, { label: string; tone: Tone; help: string }> = {
  'in-memory': { label: 'From her recipe', tone: 'leaf', help: 'Grounded in what she recorded' },
  'partly-known': { label: 'Partly known', tone: 'gold', help: 'She says what she knows and names the gap' },
  'not-in-memory': { label: 'Not in her memory', tone: 'rose', help: 'She asks before anything is looked up' },
  'off-topic': { label: 'Back to the kitchen', tone: 'neutral', help: 'She is a recipe keeper, not a chatbot' },
  narrator: { label: 'From the internet', tone: 'indigo', help: 'Narrator voice, not hers' },
}
export function RungBadge({ rung }: { rung: Rung }) {
  const m = rungMeta[rung]
  return <Pill tone={m.tone}>{m.label}</Pill>
}

export function PageHeader({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl sm:text-4xl font-semibold">{title}</h1>
        {sub && <p className="mt-2 text-muted text-lg">{sub}</p>}
      </div>
      {children}
    </header>
  )
}

export { cx }
