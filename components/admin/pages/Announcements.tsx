'use client'

import { ArrowRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { post } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney } from '@/lib/admin/client/format'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { Id } from '../ui/Misc'
import { PageHeader } from '../ui/Layout'
import { Status, Tag } from '../ui/Status'

type Row = Record<string, any>
const STATUSES = ['DRAFT', 'PUBLISHED', 'IN_NEGOTIATION', 'ASSIGNED', 'COMPLETED', 'CANCELLED']

export default function Announcements() {
  const t = useTranslations('admin.announcements')
  const locale = useLocale()
  const options = useStatusOptions(STATUSES)
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options }]
  const actions: ActionDef<Row>[] = [
    {
      id: 'cancel',
      label: t('actions.cancel'),
      tone: 'danger',
      show: (r) => !['COMPLETED', 'CANCELLED'].includes(r.status),
      title: t('actions.cancelTitle'),
      text: t('actions.cancelText'),
      confirmLabel: t('actions.cancelConfirm'),
      success: t('actions.cancelDone'),
      reason: 'required',
      run: (r, reason) => post(`/api/v1/admin/announcements/${r.id}/cancel`, undefined, { reason }),
    },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <ResourceList<Row>
        path="/api/v1/admin/announcements"
        serverSearch
        filters={filters}
        actions={actions}
        rowKey={(r) => String(r.id)}
        detailTitle={(r) => r.title ?? t('detail')}
        columns={[
          { key: 'title', header: t('cols.title'), cell: (r) => <span className="font-medium">{r.title ?? '—'}</span> },
          { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
          { key: 'client', header: t('cols.client'), hideBelow: 'lg', cell: (r) => r.client_name ?? <Id value={r.client_id} /> },
          { key: 'urgency', header: t('cols.urgency'), hideBelow: 'md', cell: (r) => (r.urgency ? <Tag>{r.urgency}</Tag> : <span className="text-adm-faint">—</span>) },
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
          { key: 'amount', header: t('cols.amount'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(r.offered_amount, r.currency, locale)}</span> },
          { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.created_at, locale)}</span> },
        ]}
      />
    </>
  )
}
