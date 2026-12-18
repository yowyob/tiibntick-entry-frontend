'use client'

import { useLocale, useTranslations } from 'next-intl'
import { get, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import ResourceList from '../ResourceList'
import type { FilterDef } from '../ResourceList'
import { Notice, PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Tag } from '../ui/Status'

type Row = Record<string, any>

export default function Audit() {
  const t = useTranslations('admin.audit')
  const locale = useLocale()
  const filters: FilterDef[] = [
    { key: 'action', label: t('filters.action'), type: 'text', placeholder: 'ESCROW_RELEASE' },
    { key: 'objectType', label: t('filters.objectType'), type: 'text' },
    { key: 'objectId', label: t('filters.objectId'), type: 'text' },
    { key: 'actor', label: t('filters.actor'), type: 'text' },
    { key: 'from', label: t('filters.from'), type: 'date' },
    { key: 'to', label: t('filters.to'), type: 'date' },
  ]
  const fetchRows = async (f: Record<string, string>, page: number, size: number) =>
    unwrapList<Row>(
      await get('/api/v1/admin/audit', {
        actor: f.actor,
        action: f.action,
        objectType: f.objectType,
        objectId: f.objectId,
        from: f.from ? `${f.from}T00:00:00Z` : undefined,
        to: f.to ? `${f.to}T23:59:59Z` : undefined,
        page,
        size,
      }),
    )
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-5">
        <Notice tone="info">{t('immutable')}</Notice>
        <ResourceList<Row>
          fetchRows={fetchRows}
          pageSize={50}
          filters={filters}
          rowKey={(r, i) => String(r.id ?? i)}
          detailTitle={(r) => r.action ?? t('detail')}
          columns={[
            { key: 'when', header: t('cols.when'), cell: (r) => <span className="whitespace-nowrap text-adm-mute">{formatDateTime(r.occurred_at ?? r.occurredAt, locale)}</span> },
            { key: 'action', header: t('cols.action'), cell: (r) => <Tag>{r.action}</Tag> },
            { key: 'object', header: t('cols.object'), cell: (r) => (<span className="flex items-center gap-2"><span className="text-adm-mute">{r.object_type ?? r.objectType}</span><Id value={r.object_id ?? r.objectId} /></span>) },
            { key: 'actor', header: t('cols.actor'), hideBelow: 'md', cell: (r) => <Id value={r.actor_user_id ?? r.actorUserId} /> },
            { key: 'reason', header: t('cols.reason'), hideBelow: 'lg', cell: (r) => <span className="line-clamp-1 max-w-[260px] text-adm-mute">{r.reason ?? '—'}</span> },
          ]}
        />
      </div>
    </>
  )
}
