'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral'

const TONES: Record<string, Tone> = {
  ACTIVE: 'ok', APPROVED: 'ok', VERIFIED: 'ok', DELIVERED: 'ok', COMPLETED: 'ok', RELEASED: 'ok', REPAID: 'ok', SUCCESS: 'ok', SENT: 'ok',
  PUBLISHED: 'ok', AVAILABLE: 'ok', ACCEPTED: 'ok', PAID: 'ok', OPEN_OK: 'ok', TRUE: 'ok', DONE: 'ok', CONFIGURED: 'ok',
  PENDING: 'warn', HELD: 'warn', FROZEN: 'warn', SUSPENDED: 'warn', ROTATING: 'warn', OPEN: 'warn', DRAFT: 'warn', IN_TRANSIT: 'warn',
  IN_PROGRESS: 'warn', ASSIGNED: 'warn', PICKED_UP: 'warn', AT_RELAY_HUB: 'warn', SUBMITTED: 'warn', PARTIAL: 'warn', RETURN_REQUESTED: 'warn',
  REJECTED: 'bad', REVOKED: 'bad', FAILED: 'bad', CANCELLED: 'bad', CANCELED: 'bad', EXPIRED: 'bad', DEAD: 'bad', DECOMMISSIONED: 'bad',
  DELIVERY_FAILED: 'bad', LOST: 'bad', DAMAGED: 'bad', NOT_HANDLED: 'bad', UNDER_DISPUTE: 'warn', RETURN_IN_TRANSIT: 'warn',
  REFUNDED: 'bad', WRITTEN_OFF: 'bad', ERROR: 'bad', DENIED: 'bad', ACCESS_DENIED: 'bad', FALSE: 'bad', MISSING: 'bad',
}

const DOT: Record<Tone, string> = { ok: 'bg-adm-ok', warn: 'bg-adm-warn', bad: 'bg-adm-bad', info: 'bg-adm-info', neutral: 'bg-adm-faint' }
const TEXT: Record<Tone, string> = { ok: 'text-adm-ink', warn: 'text-adm-ink', bad: 'text-adm-ink', info: 'text-adm-ink', neutral: 'text-adm-mute' }

export function toneOf(value: unknown): Tone {
  return TONES[String(value ?? '').toUpperCase()] ?? 'neutral'
}

function prettify(raw: string): string {
  const s = raw.replace(/[_-]+/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Statut : un point de couleur et un libellé, sans pastille lourde. */
export function Status({ value, tone, label }: { value: unknown; tone?: Tone; label?: string }) {
  const t = useTranslations('admin.status')
  if (value === null || value === undefined || value === '') return <span className="text-adm-faint">—</span>
  const key = String(value).toUpperCase()
  const resolved = tone ?? toneOf(key)
  const text = label ?? (t.has(key) ? t(key) : prettify(String(value)))
  return (
    <span className={clsx('inline-flex items-center gap-2 text-[13px]', TEXT[resolved])}>
      <span className={clsx('h-1.5 w-1.5 shrink-0 rounded-full', DOT[resolved])} aria-hidden />
      {text}
    </span>
  )
}

/** Petite étiquette neutre (type, rôle, environnement). */
export function Tag({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  const styles: Record<Tone, string> = {
    neutral: 'border-adm-line bg-adm-panel text-adm-mute',
    ok: 'border-adm-ok/25 bg-adm-ok/5 text-adm-ok',
    warn: 'border-adm-warn/30 bg-adm-warn/5 text-adm-warn',
    bad: 'border-adm-bad/25 bg-adm-bad/5 text-adm-bad',
    info: 'border-adm-info/25 bg-adm-info/5 text-adm-info',
  }
  return <span className={clsx('inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11.5px] font-medium leading-none', styles[tone])}>{children}</span>
}
