'use client'

import { useLocale, useTranslations } from 'next-intl'
import { del, put } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber } from '@/lib/admin/client/format'
import { useAccountActions } from '../cases/account-actions'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'

type Row = Record<string, any>
const STATUSES = ['ACTIVE', 'SUSPENDED', 'REVOKED']
const BASE = '/api/v1/admin/tnt-go-freelancer/clients'

export default function Customers() {
  const t = useTranslations('admin.customers')
  const locale = useLocale()
  const options = useStatusOptions(STATUSES)
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options }]
  const account = useAccountActions<Row>((r) => r.coreUserId ?? r.userId)
  const actions: ActionDef<Row>[] = [
    { id: 'suspend', label: t('actions.suspend'), show: (r) => r.status === 'ACTIVE', title: t('actions.suspendTitle'), text: t('actions.suspendText'), confirmLabel: t('actions.suspend'), success: t('actions.suspendDone'), reason: 'required', run: (r, reason) => put(`${BASE}/${r.id}/suspend`, undefined, { reason }) },
    { id: 'activate', label: t('actions.activate'), show: (r) => r.status === 'SUSPENDED', title: t('actions.activateTitle'), text: t('actions.activateText'), confirmLabel: t('actions.activate'), success: t('actions.activateDone'), reason: 'required', run: (r, reason) => put(`${BASE}/${r.id}/activate`, undefined, { reason }) },
    { id: 'revoke', label: t('actions.revoke'), tone: 'danger', show: (r) => r.status !== 'REVOKED', title: t('actions.revokeTitle'), text: t('actions.revokeText'), confirmLabel: t('actions.revoke'), success: t('actions.revokeDone'), reason: 'required', run: (r, reason) => put(`${BASE}/${r.id}/revoke`, undefined, { reason }) },
    { id: 'delete', label: t('actions.delete'), tone: 'danger', title: t('actions.deleteTitle'), text: t('actions.deleteText'), confirmLabel: t('actions.delete'), success: t('actions.deleteDone'), reason: 'required', run: (r, reason) => del(`${BASE}/${r.id}`, { reason }) },
    ...account.actions,
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <ResourceList<Row>
        path={BASE}
        serverSearch
        filters={filters}
        actions={actions}
        rowKey={(r) => String(r.id)}
        detailTitle={() => t('detail')}
        columns={[
          { key: 'id', header: t('cols.id'), cell: (r) => <Id value={r.id} /> },
          { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
          { key: 'loyalty', header: t('cols.loyalty'), hideBelow: 'md', cell: (r) => (r.loyaltyStatus ? <Tag>{r.loyaltyStatus}</Tag> : <span className="text-adm-faint">—</span>) },
          { key: 'orders', header: t('cols.orders'), align: 'right', hideBelow: 'md', cell: (r) => <span className="tnum">{formatNumber(r.totalOrders ?? 0, locale)}</span> },
          { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.createdAt, locale)}</span> },
        ]}
      />
      {account.dialog}
    </>
  )
}
