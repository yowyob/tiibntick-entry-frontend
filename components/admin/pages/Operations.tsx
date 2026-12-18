'use client'

import { useLocale, useTranslations } from 'next-intl'
import { get, post } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import IdActions from '../IdActions'
import type { IdAction } from '../IdActions'
import { JsonView } from '../ui/Misc'
import { Modal } from '../ui/Dialog'
import Button from '../ui/Button'
import { useState } from 'react'
import ResourceList from '../ResourceList'
import type { ActionDef } from '../ResourceList'
import { Notice, PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'

type Row = Record<string, any>

export default function Operations() {
  const t = useTranslations('admin.operations')
  const locale = useLocale()
  const [resolved, setResolved] = useState<unknown>()
  const maintenance: IdAction[] = [
    { id: 'provision', title: t('maintenance.provision.title'), text: t('maintenance.provision.text'), confirmLabel: t('maintenance.provision.confirm'), success: t('maintenance.provision.done'), fields: [], run: () => post('/api/v1/admin/role-templates/provision') },
    { id: 'init-options', title: t('maintenance.options.title'), text: t('maintenance.options.text'), confirmLabel: t('maintenance.options.confirm'), success: t('maintenance.options.done'), fields: [], run: () => post('/api/v1/admin/settings/tnt-platform-options/initialize') },
    {
      id: 'kernel-resolve', title: t('maintenance.resolve.title'), text: t('maintenance.resolve.text'), confirmLabel: t('maintenance.resolve.confirm'), success: t('maintenance.resolve.done'),
      fields: [{ name: 'code', label: t('maintenance.resolve.code'), required: true, placeholder: 'gofp-admin:manage' }],
      run: (v) => get(`/api/v1/admin/permissions/${encodeURIComponent(v.code)}/kernel-resolve`),
      onResult: setResolved,
    },
  ]
  const actions: ActionDef<Row>[] = [
    { id: 'supersede', label: t('actions.supersede'), title: t('actions.supersedeTitle'), text: t('actions.supersedeText'), confirmLabel: t('actions.supersede'), success: t('actions.supersedeDone'), reason: 'required', run: (r, reason) => post('/api/v1/admin/role-sync-outbox/dead/supersede', { ids: [r.id], reason }) },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-5">
        <ResourceList<Row>
          title={t('outbox.title')}
          description={t('outbox.description')}
          path="/api/v1/admin/role-sync-outbox/dead"
          paginate={false}
          fixedQuery={{ limit: 100 }}
          actions={actions}
          rowKey={(r) => String(r.id)}
          detailTitle={(r) => r.operation ?? t('detail')}
          empty={<div className="px-6 py-12 text-center"><p className="font-adm-serif text-[22px] text-adm-ink">{t('outbox.emptyTitle')}</p><p className="mx-auto mt-1.5 max-w-sm text-[13.5px] text-adm-mute">{t('outbox.emptyText')}</p></div>}
          columns={[
            { key: 'op', header: t('cols.operation'), cell: (r) => <span className="font-adm-mono text-[12.5px]">{r.operation}</span> },
            { key: 'aggregate', header: t('cols.aggregate'), hideBelow: 'md', cell: (r) => (<span className="flex items-center gap-2"><span className="text-adm-mute">{r.aggregateType}</span><Id value={r.aggregateId} /></span>) },
            { key: 'attempts', header: t('cols.attempts'), align: 'right', cell: (r) => <span className="tnum">{r.attemptCount}</span> },
            { key: 'error', header: t('cols.error'), hideBelow: 'lg', cell: (r) => <span className="line-clamp-1 max-w-[320px] text-adm-bad/90">{r.lastError ?? '—'}</span> },
            { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.createdAt, locale)}</span> },
          ]}
        />
        <IdActions actions={maintenance} columns={3} />
        <Notice tone="info" title={t('kafka.title')}>{t('kafka.text')}</Notice>
        <Modal open={resolved !== undefined} onClose={() => setResolved(undefined)} title={t('maintenance.resolve.resultTitle')} footer={<Button variant="primary" onClick={() => setResolved(undefined)}>{t('maintenance.resolve.close')}</Button>}>
          <JsonView value={resolved} />
        </Modal>
      </div>
    </>
  )
}
