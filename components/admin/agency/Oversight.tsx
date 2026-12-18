'use client'

import { AsyncBlock, ErrorState, SkeletonLines } from '../ui/States'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import CaseBoard from '../cases/CaseBoard'
import { JsonView } from '../ui/Misc'
import Tabs from '../ui/Tabs'
import type { AgencyCtx } from './AgencyScope'
import type { Row } from './shared'

function Disputes({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.disputes')
  const locale = useLocale()
  const { base } = ctx
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/disputes`))}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.reference ?? t('detail')}
      card={(r) => ({
        title: r.reference ?? '—',
        subtitle: r.description,
        status: r.status,
        since: r.filedAt,
        meta: [
          { label: t('category'), value: r.category ?? '—' },
          { label: t('priority'), value: r.priority ?? '—' },
          { label: t('filed'), value: formatDateTime(r.filedAt, locale) },
        ],
      })}
    />
  )
}

function Incidents({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.incidents')
  const locale = useLocale()
  const { base } = ctx
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/incidents`))}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.referenceCode ?? t('detail')}
      card={(r) => ({
        title: r.referenceCode ?? '—',
        subtitle: r.description,
        status: r.status,
        since: r.reportedAt,
        meta: [
          { label: t('type'), value: r.type ?? '—' },
          { label: t('reported'), value: formatDateTime(r.reportedAt, locale) },
        ],
      })}
    />
  )
}

/** Tableau de bord, rapports et réglages de l'agence, tels que le Core les calcule. */
function Dashboard({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.dashboard')
  const { base } = ctx
  const q = useQuery(
    async () => {
      const [dashboard, reports, settings] = await Promise.allSettled([get(`${base}/dashboard`), get(`${base}/reports`), get(`${base}/settings`)])
      const val = (r: PromiseSettledResult<unknown>) => (r.status === 'fulfilled' ? unwrap(r.value) : { error: String((r.reason as Error)?.message ?? r.reason) })
      return { dashboard: val(dashboard), reports: val(reports), settings: val(settings) }
    },
    [base],
  )
  if (!q.data) return <AsyncBlock query={q} skeleton={<SkeletonLines lines={8} />}>{() => null}</AsyncBlock>
  return (
    <div className="space-y-6">
      {(['dashboard', 'reports', 'settings'] as const).map((k) => (
        <section key={k} className="space-y-2">
          <h3 className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t(`sections.${k}`)}</h3>
          {q.data?.[k]?.error ? <ErrorState error={new Error(q.data[k].error)} onRetry={q.reload} retrying={q.loading} /> : <JsonView value={q.data?.[k]} />}
        </section>
      ))}
    </div>
  )
}

export default function Oversight({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.oversight')
  const [tab, setTab] = useState('dashboard')
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'dashboard', label: t('tabs.dashboard') }, { id: 'disputes', label: t('tabs.disputes') }, { id: 'incidents', label: t('tabs.incidents') }]} />
      {tab === 'dashboard' && <Dashboard ctx={ctx} />}
      {tab === 'disputes' && <Disputes ctx={ctx} />}
      {tab === 'incidents' && <Incidents ctx={ctx} />}
    </div>
  )
}
