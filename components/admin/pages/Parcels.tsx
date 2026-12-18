'use client'

import { AlertTriangle, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { get, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { FilterDef } from '../ResourceList'
import { DescriptionList, Notice, PageHeader, Stat, StatRow } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { AsyncBlock, SkeletonLines, SkeletonStats } from '../ui/States'
import { Status } from '../ui/Status'
import Tabs from '../ui/Tabs'

type Row = Record<string, any>
const BASE = '/api/v1/admin/parcels'
const STATUSES = ['CREATED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'AT_RELAY_HUB', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'UNDER_DISPUTE', 'RETURN_REQUESTED', 'RETURN_IN_TRANSIT', 'RETURNED', 'LOST', 'DAMAGED']
const QUEUES = ['RETURN_BLOCKED', 'RETURN_GUARANTEE', 'UNPUBLISHED_RETURN_DRAFT']

const code = (value: unknown) => <span className="font-adm-mono text-[12.5px] font-medium">{(value as string) ?? '—'}</span>

/** La file d'assistance mélange colis, livraisons et brouillons d'annonce : retrouver le colis de la ligne. */
const parcelOf = (row: Row) => String(row.parcel_id ?? row.id)

export default function Parcels() {
  const t = useTranslations('admin.parcels')
  const locale = useLocale()
  const generic = useStatusOptions(STATUSES)
  const options = generic.map((o) => (t.has(`statusLabels.${o.value}`) ? { ...o, label: t(`statusLabels.${o.value}`) } : o))
  const [tab, setTab] = useState('all')
  const stats = useQuery(async () => unwrap<Row>(await get(`${BASE}/stats`)), [])

  const filters: FilterDef[] = [
    { key: 'status', label: t('filters.status'), type: 'select', options },
    { key: 'trackingCode', label: t('filters.trackingCode'), type: 'text', placeholder: 'TNT-…' },
    { key: 'disputed', label: t('filters.disputed'), type: 'select', options: [{ value: '', label: t('filters.any') }, { value: 'true', label: t('filters.yes') }, { value: 'false', label: t('filters.no') }] },
  ]
  const created = { key: 'created', header: t('cols.created'), hideBelow: 'lg' as const, cell: (r: Row) => <span className="text-adm-mute">{formatDateTime(r.created_at, locale)}</span> }

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-5">
        {!stats.error && (
          <AsyncBlock query={stats} skeleton={<SkeletonStats />}>
            {(s) => (
              <StatRow>
                <Stat index={0} label={t('stats.total')} value={formatNumber(s.total ?? 0, locale)} />
                <Stat index={1} label={t('stats.inTransit')} value={formatNumber(s.by_status?.IN_TRANSIT ?? 0, locale)} />
                <Stat index={2} label={t('stats.disputed')} value={formatNumber(s.by_status?.UNDER_DISPUTE ?? 0, locale)} />
                <Stat index={3} label={t('stats.blocked')} value={formatNumber(s.blocked_returns ?? 0, locale)} accent={!!s.blocked_returns} hint={t('stats.blockedHint', { max: s.max_failed_returns ?? 3 })} />
              </StatRow>
            )}
          </AsyncBlock>
        )}

        <Tabs items={[{ id: 'all', label: t('tabs.all') }, { id: 'support', label: t('tabs.support') }]} value={tab} onChange={setTab} />

        {tab === 'all' ? (
          <ResourceList<Row>
            key="all"
            path={BASE}
            serverSearch
            filters={filters}
            rowKey={(r) => String(r.id)}
            detailTitle={(r) => r.tracking_code ?? t('detail')}
            detail={(r) => <ParcelDetail id={String(r.id)} />}
            columns={[
              { key: 'code', header: t('cols.code'), cell: (r) => code(r.tracking_code) },
              { key: 'designation', header: t('cols.designation'), hideBelow: 'md', cell: (r) => r.designation ?? '—' },
              {
                key: 'status',
                header: t('cols.status'),
                cell: (r) => (
                  <span className="inline-flex items-center gap-2">
                    <ParcelStatus value={r.status} />
                    {r.open_dispute_id && <AlertTriangle size={13} className="text-adm-warn" aria-label={t('openDispute')} />}
                  </span>
                ),
              },
              {
                key: 'route',
                header: t('cols.route'),
                hideBelow: 'lg',
                cell: (r) => (
                  <span className="inline-flex items-center gap-1.5 text-adm-mute">
                    {r.pickup_city ?? '—'} <ArrowRight size={12} className="text-adm-faint" /> {r.delivery_city ?? '—'}
                  </span>
                ),
              },
              { key: 'recipient', header: t('cols.recipient'), hideBelow: 'md', cell: (r) => r.recipient_name ?? '—' },
              created,
            ]}
          />
        ) : (
          <ResourceList<Row>
            key="support"
            filters={[{ key: 'type', label: t('filters.queue'), type: 'select', initial: QUEUES[0], options: QUEUES.map((v) => ({ value: v, label: t(`queues.${v}`) })) }]}
            fetchRows={async (values, page, size) => unwrapList<Row>(await get(`${BASE}/support-queue`, { type: values.type || QUEUES[0], page, size }))}
            rowKey={(r) => String(r.id)}
            detailTitle={(r) => r.tracking_code ?? r.title ?? t('detail')}
            detail={(r) => <ParcelDetail id={parcelOf(r)} />}
            columns={[
              { key: 'code', header: t('cols.code'), cell: (r) => code(r.tracking_code) },
              { key: 'subject', header: t('cols.subject'), cell: (r) => r.designation ?? r.title ?? r.return_guarantee_reason ?? '—' },
              { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.return_guarantee_status ?? r.status} /> },
              created,
            ]}
          />
        )}
      </div>
    </>
  )
}

/** Le statut d'un colis, accordé au masculin là où le libellé commun vaut pour une livraison. */
function ParcelStatus({ value }: { value: string }) {
  const t = useTranslations('admin.parcels')
  return <Status value={value} label={t.has(`statusLabels.${value}`) ? t(`statusLabels.${value}`) : undefined} />
}

/** La fiche d'un colis : où il est, qui l'attend, ses livraisons, et ce qui peut encore être décidé. */
function ParcelDetail({ id }: { id: string }) {
  const t = useTranslations('admin.parcels')
  const locale = useLocale()
  const query = useQuery(async () => unwrap<Row>(await get(`${BASE}/${id}`)), [id])
  return (
    <AsyncBlock query={query} skeleton={<SkeletonLines />}>
      {(p) => (
        <div className="space-y-6">
          {p.open_dispute_id && (
            <Notice tone="warn" title={t('dispute.title')} action={<Link href={`/${locale}/admin/disputes`} className="text-[13px] font-medium text-adm-ink underline underline-offset-4">{t('dispute.open')}</Link>}>
              {t('dispute.text')} <Id value={p.open_dispute_id} />
              {p.allowed_actions?.length > 0 && <span className="mt-1 block">{p.allowed_actions.map((a: Row) => (t.has(`decisions.${a.action}`) ? t(`decisions.${a.action}`) : a.action)).join(' · ')}</span>}
            </Notice>
          )}
          <DescriptionList
            items={[
              { label: t('cols.status'), value: <ParcelStatus value={p.status} /> },
              { label: t('cols.designation'), value: p.designation },
              { label: t('fields.weight'), value: p.weight_kg != null ? `${formatNumber(p.weight_kg, locale, 2)} kg` : null },
              { label: t('fields.handling'), value: [p.fragile && t('fields.fragile'), p.perishable && t('fields.perishable')].filter(Boolean).join(', ') || null },
              { label: t('fields.sender'), value: p.sender_name ?? <Id value={p.sender_id} /> },
              { label: t('cols.recipient'), value: [p.recipient_name, p.recipient_phone].filter(Boolean).join(' · ') || null },
              { label: t('cols.route'), value: `${p.pickup_city ?? '—'} → ${p.delivery_city ?? '—'}` },
              { label: t('fields.custody'), value: <Status value={p.custody_holder_type} /> },
              { label: t('fields.failedReturns'), value: p.failed_return_count ?? 0 },
              { label: t('cols.created'), value: formatDateTime(p.created_at, locale) },
            ]}
          />
          {/* Les cas liés : absents avec un Core plus ancien, la section ne s'affiche alors pas. */}
          {[
            { title: t('disputes'), rows: p.disputes, label: (x: Row) => x.reference ?? x.category },
            { title: t('incidents'), rows: p.incidents, label: (x: Row) => String(x.type ?? '').replace(/_/g, ' ') },
          ].map(
            (group) =>
              group.rows?.length > 0 && (
                <section key={group.title}>
                  <h3 className="mb-2 text-[14.5px] font-semibold">{group.title}</h3>
                  <ul className="divide-y divide-adm-hair rounded-xl border border-adm-line">
                    {group.rows.map((x: Row) => (
                      <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]">
                        <span className="min-w-0">
                          <span className="font-medium">{group.label(x)}</span>
                          {x.description && <span className="block text-adm-mute">{x.description}</span>}
                        </span>
                        <span className="inline-flex items-center gap-3 text-adm-faint">
                          <Status value={x.status} />
                          {formatDateTime(x.created_at, locale)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
          <section>
            <h3 className="mb-2 text-[14.5px] font-semibold">{t('deliveries')}</h3>
            {p.deliveries?.length ? (
              <ul className="divide-y divide-adm-hair rounded-xl border border-adm-line">
                {p.deliveries.map((d: Row) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]">
                    <span className="inline-flex items-center gap-3">
                      <Status value={d.kind} />
                      <Status value={d.status} />
                    </span>
                    <span className="inline-flex items-center gap-3 text-adm-faint">
                      {formatDateTime(d.created_at, locale)}
                      <Id value={d.id} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-adm-faint">{t('noDelivery')}</p>
            )}
          </section>
        </div>
      )}
    </AsyncBlock>
  )
}
