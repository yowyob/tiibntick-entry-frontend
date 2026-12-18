'use client'

import { useTranslations } from 'next-intl'
import { post } from '@/lib/admin/client/api'
import ResourceList from '../ResourceList'
import type { ActionDef } from '../ResourceList'
import { PageHeader } from '../ui/Layout'
import { Status, Tag } from '../ui/Status'

type Row = Record<string, any>
const BASE = '/api/v1/billing/templates/admin'

export default function BillingTemplates() {
  const t = useTranslations('admin.billingTemplates')
  const actions: ActionDef<Row>[] = [
    { id: 'activate', label: t('actions.activate'), show: (r) => !r.active, title: t('actions.activateTitle'), text: t('actions.activateText'), confirmLabel: t('actions.activate'), success: t('actions.activateDone'), reason: 'none', run: (r) => post(`${BASE}/${r.templateCode}/activate`) },
    { id: 'deactivate', label: t('actions.deactivate'), tone: 'danger', show: (r) => !!r.active, title: t('actions.deactivateTitle'), text: t('actions.deactivateText'), confirmLabel: t('actions.deactivate'), success: t('actions.deactivateDone'), reason: 'none', run: (r) => post(`${BASE}/${r.templateCode}/deactivate`) },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <ResourceList<Row>
        path={`${BASE}/all`}
        paginate={false}
        actions={actions}
        rowKey={(r) => String(r.id ?? r.templateCode)}
        detailTitle={(r) => r.name ?? t('detail')}
        hideFields={['defaultDslRules']}
        columns={[
          { key: 'code', header: t('cols.code'), cell: (r) => <span className="font-adm-mono text-[12.5px]">{r.templateCode}</span> },
          { key: 'name', header: t('cols.name'), cell: (r) => <span className="font-medium">{r.name}</span> },
          { key: 'category', header: t('cols.category'), hideBelow: 'md', cell: (r) => (r.category ? <Tag>{r.category}</Tag> : <span className="text-adm-faint">—</span>) },
          { key: 'applicable', header: t('cols.applicable'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{Array.isArray(r.applicableTo) ? r.applicableTo.join(', ') : '—'}</span> },
          { key: 'active', header: t('cols.state'), cell: (r) => <Status value={r.active ? 'ACTIVE' : 'INACTIVE'} tone={r.active ? 'ok' : 'neutral'} /> },
        ]}
      />
    </>
  )
}
