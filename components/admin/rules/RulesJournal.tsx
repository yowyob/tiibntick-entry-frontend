'use client'

import { ScrollText } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { get, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import { diffOf, parseDetails } from '@/lib/admin/rules'
import UserName from '../chat/UserName'
import { EmptyState, Panel } from '../ui/Layout'
import { AsyncBlock, SkeletonLines } from '../ui/States'

type Entry = Record<string, any>

/**
 * Les dernières décisions inscrites au journal immuable pour une action (par exemple PLATFORM_PARCEL_RULES_CHANGED) :
 * quand, qui, pourquoi, et ce qui a changé. `refreshKey` relit le journal après une décision.
 */
export default function RulesJournal({
  action,
  namespace,
  refreshKey = 0,
  summarize,
  title,
  text,
}: {
  action: string
  /** Texte des champs : `<namespace>.fields.<champ>.label`. */
  namespace: string
  refreshKey?: number
  /** Résumé propre à l'action quand `before`/`after` ne la décrivent pas. */
  summarize?: (details: Record<string, unknown> | undefined) => ReactNode
  title?: string
  text?: string
}) {
  const t = useTranslations('admin.rules.journal')
  const f = useTranslations(namespace)
  const locale = useLocale()
  const q = useQuery(async () => unwrapList<Entry>(await get('/api/v1/admin/audit', { action, page: 0, size: 10 })), [action, refreshKey])
  const label = (key: string) => (key === '' ? t('value') : f.has(`fields.${key}.label`) ? f(`fields.${key}.label`) : key)

  return (
    <Panel title={title ?? t('title')} description={text ?? t('text')}>
      <AsyncBlock query={q} skeleton={<SkeletonLines lines={3} />}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState icon={<ScrollText size={18} />} title={t('emptyTitle')}>
              {t('emptyText')}
            </EmptyState>
          ) : (
            <ol className="-my-1 divide-y divide-adm-hair">
              {rows.map((r, i) => {
                const details = parseDetails(r.details)
                const diff = diffOf(details)
                return (
                  <li key={String(r.id ?? i)} className="py-3.5">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-adm-mute">
                      <span className="tnum text-adm-ink">{formatDateTime(r.occurred_at ?? r.occurredAt, locale)}</span>
                      <span>{t('by')}</span>
                      <span className="text-adm-ink"><UserName id={r.actor_user_id ?? r.actorUserId} /></span>
                    </p>
                    {summarize ? (
                      <div className="mt-1.5 text-[13px] text-adm-ink">{summarize(details)}</div>
                    ) : (
                      diff.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-[13px]">
                          {diff.map((d) => (
                            <li key={d.key} className="text-adm-ink">
                              <span className="text-adm-mute">{label(d.key)} : </span>
                              <span className="tnum">{d.before}</span>
                              <span className="px-1.5 text-adm-faint" aria-label={t('to')}>→</span>
                              <span className="tnum font-medium">{d.after}</span>
                            </li>
                          ))}
                        </ul>
                      )
                    )}
                    <p className="mt-1.5 text-[13px] leading-snug text-adm-mute">
                      <span className="text-adm-faint">{t('reason')} : </span>
                      {r.reason ?? '—'}
                    </p>
                  </li>
                )
              })}
            </ol>
          )
        }
      </AsyncBlock>
    </Panel>
  )
}
