'use client'

import { Star } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { del, get, patch, put, unwrap } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber, hoursSince } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import QueueSplit from '../cases/QueueSplit'
import { useAccountActions } from '../cases/account-actions'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { Notice, PageHeader } from '../ui/Layout'
import { Status } from '../ui/Status'

type Row = Record<string, any>
const STATUSES = ['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED', 'REVOKED']
const BASE = '/api/v1/admin/tnt-go-freelancer/freelancers'
const byAge = (a: Row, b: Row) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()

export default function Couriers() {
  const t = useTranslations('admin.couriers')
  const locale = useLocale()
  const options = useStatusOptions(STATUSES)
  const initial = useSearchParams().get('status') ?? ''
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: STATUSES.includes(initial) ? initial : '' }]
  const account = useAccountActions<Row>((r) => r.coreUserId ?? r.userId)

  const actions: ActionDef<Row>[] = [
    { id: 'approve', label: t('actions.approve'), show: (r) => r.status === 'PENDING', title: t('actions.approveTitle'), text: t('actions.approveText'), confirmLabel: t('actions.approve'), success: t('actions.approveDone'), reason: 'none', run: (r) => put(`${BASE}/${r.id}/validate`, undefined, { approved: true }) },
    { id: 'reject', label: t('actions.reject'), tone: 'danger', show: (r) => r.status === 'PENDING', title: t('actions.rejectTitle'), text: t('actions.rejectText'), confirmLabel: t('actions.reject'), success: t('actions.rejectDone'), reason: 'required', run: (r, reason) => put(`${BASE}/${r.id}/validate`, undefined, { approved: false, reason }) },
    { id: 'suspend', label: t('actions.suspend'), show: (r) => r.status === 'APPROVED', title: t('actions.suspendTitle'), text: t('actions.suspendText'), confirmLabel: t('actions.suspend'), success: t('actions.suspendDone'), reason: 'none', run: (r) => put(`${BASE}/${r.id}/suspend`) },
    { id: 'reactivate', label: t('actions.reactivate'), show: (r) => r.status === 'SUSPENDED', title: t('actions.reactivateTitle'), text: t('actions.reactivateText'), confirmLabel: t('actions.reactivate'), success: t('actions.reactivateDone'), reason: 'none', run: (r) => patch(`/api/v1/gofp/freelancer-profiles/${r.id}/status`, undefined, { status: 'APPROVED' }) },
    {
      id: 'price',
      label: t('actions.price'),
      show: (r) => r.status === 'APPROVED' || r.status === 'SUSPENDED',
      title: t('actions.priceTitle'),
      text: t('actions.priceText'),
      confirmLabel: t('actions.priceConfirm'),
      success: t('actions.priceDone'),
      reason: 'none',
      fields: [{ name: 'price', label: t('actions.priceField'), type: 'number', required: true }],
      run: (r, _reason, v) => put(`${BASE}/${r.id}/price`, undefined, { price: v.price }),
    },
    { id: 'revoke', label: t('actions.revoke'), tone: 'danger', show: (r) => r.status === 'APPROVED' || r.status === 'SUSPENDED', title: t('actions.revokeTitle'), text: t('actions.revokeText'), confirmLabel: t('actions.revoke'), success: t('actions.revokeDone'), reason: 'none', run: (r) => put(`${BASE}/${r.id}/revoke`) },
    { id: 'delete', label: t('actions.delete'), tone: 'danger', title: t('actions.deleteTitle'), text: t('actions.deleteText'), confirmLabel: t('actions.delete'), success: t('actions.deleteDone'), reason: 'required', run: (r, reason) => del(`${BASE}/${r.id}`, { reason }) },
    ...account.actions,
  ]

  const facts = (r: Row) => [
    { label: t('cols.status'), value: <Status value={r.status} /> },
    { label: t('cols.availability'), value: <Status value={r.availabilityStatus} /> },
    { label: t('cols.rating'), value: r.rating ? formatNumber(r.rating, locale, 1) : '—' },
    { label: t('cols.deliveries'), value: formatNumber(r.totalDeliveries ?? 0, locale) },
    { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
  ]

  const queue = (setCount: (n: number) => void) => (
    <CaseBoard<Row>
      path={BASE}
      serverSearch
      fixedQuery={{ status: 'PENDING' }}
      paginate
      sort={byAge}
      onLoaded={(rows) => setCount(rows.length)}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('queue.emptyTitle')}
      emptyText={t('queue.emptyText')}
      caseTitle={(r) => r.commercialName ?? t('detail')}
      card={(r) => ({
        title: r.commercialName ?? t('detail'),
        subtitle: r.description,
        status: r.status,
        since: r.createdAt,
        tone: hoursSince(r.createdAt) > 48 ? 'warn' : 'neutral',
        meta: [
          { label: t('cols.availability'), value: <Status value={r.availabilityStatus} /> },
          { label: t('cols.rating'), value: r.rating ? formatNumber(r.rating, locale, 1) : '—' },
          { label: t('cols.deliveries'), value: formatNumber(r.totalDeliveries ?? 0, locale) },
          { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      summary={facts}
      lookup={{ label: t('queue.lookup'), placeholder: 'UUID', picker: 'freelancer', find: async (id) => unwrap<Row>(await get(`${BASE}/${id}`)) }}
    />
  )

  const all = (
    <ResourceList<Row>
      path={BASE}
      serverSearch
      filters={filters}
      actions={actions}
      rowKey={(r) => String(r.id)}
      detailTitle={(r) => r.commercialName ?? t('detail')}
      columns={[
        { key: 'name', header: t('cols.name'), cell: (r) => <span className="font-medium">{r.commercialName ?? '—'}</span> },
        { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
        { key: 'availability', header: t('cols.availability'), hideBelow: 'md', cell: (r) => <Status value={r.availabilityStatus} /> },
        { key: 'rating', header: t('cols.rating'), hideBelow: 'md', align: 'right', cell: (r) => (r.rating ? <span className="tnum inline-flex items-center gap-1"><Star size={12} className="text-adm-accent" fill="currentColor" />{formatNumber(r.rating, locale, 1)}</span> : <span className="text-adm-faint">—</span>) },
        { key: 'deliveries', header: t('cols.deliveries'), hideBelow: 'lg', align: 'right', cell: (r) => <span className="tnum">{formatNumber(r.totalDeliveries ?? 0, locale)}</span> },
        { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.createdAt, locale)}</span> },
      ]}
    />
  )

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-5">
        <Notice tone="info">{t('autoApprove')}</Notice>
        <QueueSplit queueLabel={t('queue.tab')} allLabel={t('queue.all')} initial={initial && initial !== 'PENDING' ? 'all' : 'queue'} queue={queue} all={all} />
      </div>
      {account.dialog}
    </>
  )
}
