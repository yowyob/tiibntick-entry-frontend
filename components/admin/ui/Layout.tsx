'use client'

import clsx from 'clsx'
import { AlertTriangle, Info, CheckCircle2 } from 'lucide-react'
import type { ReactNode } from 'react'

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="adm-rise mb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="mb-2 text-[11.5px] font-medium uppercase tracking-[0.14em] text-adm-faint">{eyebrow}</p>}
        <h1 className="font-adm-serif text-[38px] leading-[1.05] tracking-[-0.01em] text-adm-ink">{title}</h1>
        {description && <p className="mt-3 text-[14px] leading-relaxed text-adm-mute">{description}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Panel({ title, description, actions, children, className, flush, index = 0 }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean; index?: number }) {
  return (
    <section className={clsx('adm-rise rounded-xl border border-adm-line bg-adm-panel', className)} style={{ ['--i' as string]: index }}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-4 border-b border-adm-hair px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[14.5px] font-semibold tracking-[-0.005em] text-adm-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] leading-snug text-adm-mute">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, hint, index = 0, accent }: { label: ReactNode; value: ReactNode; hint?: ReactNode; index?: number; accent?: boolean }) {
  return (
    <div className="adm-rise px-6 py-5" style={{ ['--i' as string]: index }}>
      <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{label}</p>
      <p className={clsx('tnum mt-2 font-adm-serif text-[44px] leading-none tracking-[-0.02em]', accent ? 'text-adm-accent' : 'text-adm-ink')}>{value}</p>
      {hint && <p className="mt-2 text-[12.5px] text-adm-mute">{hint}</p>}
    </div>
  )
}

export function StatRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 divide-x divide-adm-hair overflow-hidden rounded-xl border border-adm-line bg-adm-panel lg:grid-cols-4 [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-adm-hair lg:[&>*:nth-child(n+3)]:border-t-0">{children}</div>
}

export function Notice({ tone = 'info', title, children, action }: { tone?: 'info' | 'warn' | 'ok' | 'bad'; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle
  const styles = {
    info: 'border-adm-info/20 bg-adm-info/[0.04] text-adm-info',
    warn: 'border-adm-warn/25 bg-adm-warn/[0.05] text-adm-warn',
    ok: 'border-adm-ok/20 bg-adm-ok/[0.04] text-adm-ok',
    bad: 'border-adm-bad/25 bg-adm-bad/[0.04] text-adm-bad',
  }[tone]
  return (
    <div className={clsx('flex flex-wrap items-start gap-x-3 gap-y-2.5 rounded-xl border px-4 py-3.5', styles)} role={tone === 'bad' || tone === 'warn' ? 'alert' : 'status'}>
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden />
      {/* Sur un écran étroit, le bouton passe sous le texte au lieu de l'écraser. */}
      <div className="min-w-0 flex-1 basis-[13rem] text-[13.5px] leading-relaxed">
        {title && <p className="font-medium text-adm-ink">{title}</p>}
        {children && <div className={clsx(title && 'mt-0.5', 'text-adm-mute')}>{children}</div>}
      </div>
      {action && <div className="max-sm:ml-7">{action}</div>}
    </div>
  )
}

export function DescriptionList({ items }: { items: Array<{ label: ReactNode; value: ReactNode }> }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,160px)_1fr] gap-x-6 gap-y-3 text-[13.5px]">
      {items.map((it, i) => (
        <div key={i} className="contents">
          <dt className="text-adm-faint">{it.label}</dt>
          <dd className="min-w-0 break-words text-adm-ink">{it.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={clsx('adm-skeleton block h-4', className)} aria-hidden />
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-adm-line bg-adm-sunken text-adm-faint">{icon}</div>}
      <p className="font-adm-serif text-[22px] leading-tight text-adm-ink">{title}</p>
      {children && <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-adm-mute">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
