'use client'

import clsx from 'clsx'
import { ArrowUpRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { formatAge } from '@/lib/admin/client/format'
import { Status } from '../ui/Status'
import type { CaseCardModel } from './types'

/**
 * Une demande à traiter, en carte : statut et ancienneté en haut, le titre, deux lignes de contexte,
 * quelques repères, puis « Traiter ». Toute la carte est cliquable et ouvre la fiche de la demande.
 */
export default function CaseCard({ model, onOpen, index = 0 }: { model: CaseCardModel; onOpen: () => void; index?: number }) {
  const t = useTranslations('admin.cases')
  const locale = useLocale()
  const age = model.since ? formatAge(model.since, locale) : ''
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ ['--i' as string]: Math.min(index, 12) }}
      className={clsx(
        'adm-rise group relative flex w-full flex-col rounded-xl border bg-adm-panel p-4 text-left transition-all duration-200',
        'hover:-translate-y-px hover:border-adm-faint/60 hover:shadow-[0_8px_24px_-14px_rgba(20,19,15,0.35)]',
        model.tone === 'bad' ? 'border-adm-bad/40' : model.tone === 'warn' ? 'border-adm-warn/40' : 'border-adm-line',
      )}
    >
      {model.tone && model.tone !== 'neutral' && (
        <span aria-hidden className={clsx('absolute inset-y-3 left-0 w-[3px] rounded-r-full', model.tone === 'bad' ? 'bg-adm-bad' : 'bg-adm-warn')} />
      )}
      <div className="flex items-center justify-between gap-3">
        {model.status ? <Status value={model.status} label={model.statusLabel} /> : <span />}
        {age && <span className="shrink-0 text-[12px] text-adm-faint">{age}</span>}
      </div>
      <p className="mt-3 line-clamp-2 text-[15px] font-medium leading-snug text-adm-ink">{model.title}</p>
      {model.subtitle && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-adm-mute">{model.subtitle}</p>}
      {model.meta && model.meta.length > 0 && (
        <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-adm-hair pt-3">
          {model.meta.slice(0, 4).map((m, i) => (
            <div key={i} className="min-w-0">
              <dt className="text-[11px] uppercase tracking-[0.08em] text-adm-faint">{m.label}</dt>
              <dd className="mt-0.5 truncate text-[13px] text-adm-ink">{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <span className="mt-4 inline-flex items-center gap-1 self-end text-[12.5px] font-medium text-adm-accent opacity-80 transition-opacity group-hover:opacity-100">
        {t('handle')} <ArrowUpRight size={13} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </button>
  )
}
