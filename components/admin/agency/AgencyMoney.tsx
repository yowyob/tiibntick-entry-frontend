'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, patch, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef, FilterDef } from '../cases/types'
import { useStatusOptions } from '../ResourceList'
import { Notice } from '../ui/Layout'
import { Id } from '../ui/Misc'
import Tabs from '../ui/Tabs'
import type { AgencyCtx } from './AgencyScope'
import { act, is, type Row } from './shared'

const COMMISSION_STATUS = ['CALCULATED', 'VALIDATED', 'PAID', 'DISPUTED']

/** Commissions des livreurs : valider, payer (le paiement sort du portefeuille), contester. */
function Commissions({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.commissions')
  const locale = useLocale()
  const { where, base } = ctx
  const options = useStatusOptions(COMMISSION_STATUS)
  const filters: FilterDef[] = [{ key: 'status', label: t('status'), type: 'select', options, initial: 'VALIDATED' }]
  const actions: ActionDef<Row>[] = [
    act(t, 'validate', (r) => patch(`${where}/commissions/${r.id}/validate`), { show: (r) => is(r, 'CALCULATED') }),
    act(t, 'pay', (r) => patch(`${where}/commissions/${r.id}/pay`), { show: (r) => is(r, 'VALIDATED') }),
    act(t, 'dispute', (r, reason) => post(`${where}/commissions/${r.id}/dispute`, { reason }), { show: (r) => !is(r, 'PAID', 'DISPUTED'), tone: 'danger', reason: 'required' }),
  ]
  return (
    <div className="space-y-4">
      <Notice tone="warn">{t('payNote')}</Notice>
      <CaseBoard<Row>
        filters={filters}
        fetchRows={async () => unwrapList<Row>(await get(`${base}/commissions`))}
        clientFilter={(r, f) => !f.status || String(r.status).toUpperCase() === f.status}
        sort={(a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()}
        actions={actions}
        rowKey={(r) => String(r.id)}
        emptyTitle={t('emptyTitle')}
        emptyText={t('emptyText')}
        caseTitle={() => t('detail')}
        card={(r) => ({
          title: formatMoney(r.amount, r.currency ?? 'XAF', locale),
          subtitle: r.disputeReason,
          status: r.status,
          since: r.createdAt,
          tone: is(r, 'DISPUTED') ? 'bad' : 'neutral',
          meta: [
            { label: t('deliverer'), value: <Id value={r.delivererId} /> },
            { label: t('mission'), value: r.missionId ? <Id value={r.missionId} /> : '—' },
            { label: t('paidAt'), value: r.paidAt ? formatDateTime(r.paidAt, locale) : '—' },
          ],
        })}
        lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'noList', find: async (id) => unwrap<Row>(await get(`${where}/commissions/${id}`)) }}
      />
    </div>
  )
}

function Policies({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.policies')
  const locale = useLocale()
  const { where, base } = ctx
  const actions: ActionDef<Row>[] = [
    act(t, 'activate', (r) => patch(`${where}/billing-policies/${r.id}/activate`), { show: (r) => !is(r, 'ACTIVE', 'ARCHIVED') }),
    act(t, 'archive', (r) => patch(`${where}/billing-policies/${r.id}/archive`), { show: (r) => !is(r, 'ARCHIVED'), tone: 'danger' }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/billing-policies`))}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.name ?? t('detail')}
      card={(r) => ({
        title: r.name ?? '—',
        subtitle: r.description,
        status: r.status,
        meta: [
          { label: t('base'), value: formatMoney(r.basePrice, r.currency ?? 'XAF', locale) },
          { label: t('perKm'), value: formatMoney(r.pricePerKm, r.currency ?? 'XAF', locale) },
          { label: t('perKg'), value: formatMoney(r.pricePerKg, r.currency ?? 'XAF', locale) },
          { label: t('min'), value: formatMoney(r.minPrice, r.currency ?? 'XAF', locale) },
        ],
      })}
    />
  )
}

function Invoices({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.invoices')
  const locale = useLocale()
  const { where, base } = ctx
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/invoices`))}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.reference ?? t('detail')}
      card={(r) => ({
        title: r.reference ?? '—',
        subtitle: formatMoney(r.amount, r.currency ?? 'XAF', locale),
        status: r.status,
        meta: [{ label: t('mission'), value: r.missionId ? <Id value={r.missionId} /> : '—' }],
      })}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'noList', find: async (id) => unwrap<Row>(await get(`${where}/invoices/${id}`)) }}
    />
  )
}

export default function AgencyMoney({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.money')
  const [tab, setTab] = useState('commissions')
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'commissions', label: t('tabs.commissions') }, { id: 'policies', label: t('tabs.policies') }, { id: 'invoices', label: t('tabs.invoices') }]} />
      {tab === 'commissions' && <Commissions ctx={ctx} />}
      {tab === 'policies' && <Policies ctx={ctx} />}
      {tab === 'invoices' && <Invoices ctx={ctx} />}
    </div>
  )
}
