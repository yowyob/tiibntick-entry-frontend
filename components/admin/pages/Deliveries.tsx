'use client'

import { ArrowRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { post } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney } from '@/lib/admin/client/format'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status } from '../ui/Status'

type Row = Record<string, any>
const STATUSES = ['CREATED', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'AT_RELAY_HUB', 'OUT_FOR_DELIVERY', 'DELIVERY_ATTEMPT_FAILED', 'DELIVERED', 'FAILED', 'CANCELLED', 'INCIDENT_REPORTED', 'PAUSED_BY_INCIDENT', 'INCIDENT_HANDOVER']
const FINAL = ['DELIVERED', 'CANCELLED', 'FAILED']

export default function Deliveries() {
  const t = useTranslations('admin.deliveries')
  const locale = useLocale()
  const options = useStatusOptions(STATUSES)
  const filters: FilterDef[] = [
    { key: 'status', label: t('filters.status'), type: 'select', options },
    { key: 'trackingCode', label: t('filters.trackingCode'), type: 'text', placeholder: 'TNT-…' },
  ]
  const actions: ActionDef<Row>[] = [
    {
      id: 'cancel',
      label: t('actions.cancel'),
      tone: 'danger',
      show: (r) => !FINAL.includes(r.status),
      title: t('actions.cancelTitle'),
      text: t('actions.cancelText'),
      confirmLabel: t('actions.cancelConfirm'),
      success: t('actions.cancelDone'),
      reason: 'required',
      run: (r, reason) => post(`/api/v1/admin/deliveries/${r.id}/cancel`, undefined, { reason }),
    },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <ResourceList<Row>
        path="/api/v1/admin/deliveries"
        serverSearch
        filters={filters}
        actions={actions}
        rowKey={(r) => String(r.id)}
        detailTitle={(r) => r.tracking_code ?? t('detail')}
        columns={[
          { key: 'code', header: t('cols.code'), cell: (r) => <span className="font-adm-mono text-[12.5px] font-medium">{r.tracking_code ?? '—'}</span> },
          { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
          {
            key: 'route',
            header: t('cols.route'),
            hideBelow: 'md',
            cell: (r) => (
              <span className="inline-flex items-center gap-1.5 text-adm-mute">
                {r.pickup_city ?? '—'} <ArrowRight size={12} className="text-adm-faint" /> {r.delivery_city ?? '—'}
              </span>
            ),
          },
          { key: 'courier', header: t('cols.courier'), hideBelow: 'lg', cell: (r) => r.delivery_person_name ?? <Id value={r.delivery_person_id} /> },
          { key: 'amount', header: t('cols.amount'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(r.agreed_amount, r.agreed_currency, locale)}</span> },
          { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.created_at, locale)}</span> },
        ]}
      />
    </>
  )
}
