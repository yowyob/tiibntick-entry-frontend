'use client'

import { RefreshCcw } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { get, post, put, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import EntityDetails from '../EntityDetails'
import ResourceList from '../ResourceList'
import DataTable from '../ui/DataTable'
import { useQuery } from '@/lib/admin/client/use-query'
import type { ActionDef, FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import { PageHeader } from '../ui/Layout'
import { Status, Tag } from '../ui/Status'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>

function History({ row }: { row: Row }) {
  const t = useTranslations('admin.messages.history')
  const locale = useLocale()
  const q = useQuery(async () => unwrapList<Row>(await get('/api/v1/admin/i18n/messages/history', { namespace: row.namespace, key: row.key, language: row.language, variant: row.variant ?? undefined })), [row.namespace, row.key, row.language, row.variant])
  return (
    <div className="space-y-6">
      <EntityDetails row={row} />
      <div>
        <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('title')}</p>
        <div className="overflow-hidden rounded-xl border border-adm-line">
          <DataTable<Row>
            rows={q.data}
            loading={q.loading}
            error={q.error}
            onRetry={q.reload}
            rowKey={(r, i) => `${r.version ?? i}`}
            skeletonRows={3}
            columns={[
              { key: 'v', header: t('version'), cell: (r) => <span className="tnum">{r.version ?? '—'}</span> },
              { key: 'text', header: t('text'), cell: (r) => <span className="line-clamp-2 max-w-[320px] text-adm-mute">{r.text ?? '—'}</span> },
              { key: 'by', header: t('by'), hideBelow: 'md', cell: (r) => <span className="font-adm-mono text-[12px] text-adm-faint">{String(r.updatedBy ?? r.changedBy ?? '—').slice(0, 8)}</span> },
              { key: 'at', header: t('at'), cell: (r) => <span className="text-adm-mute">{formatDateTime(r.updatedAt ?? r.changedAt, locale)}</span> },
            ]}
          />
        </div>
      </div>
    </div>
  )
}

/** Catalogue des messages (gabarits de notification et textes) tenu en base : brouillon, puis publication. */
export default function Messages() {
  const t = useTranslations('admin.messages')
  const c = useTranslations('admin.common')
  const locale = useLocale()
  const toast = useToast()
  const filters: FilterDef[] = [
    { key: 'namespace', label: t('filters.namespace'), type: 'text', placeholder: 'notify' },
    { key: 'keyPrefix', label: t('filters.keyPrefix'), type: 'text', placeholder: 'notify.gofp.' },
    { key: 'language', label: t('filters.language'), type: 'select', options: [{ value: '', label: c('all') }, { value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }] },
    { key: 'draftsOnly', label: t('filters.drafts'), type: 'select', options: [{ value: '', label: c('all') }, { value: 'true', label: t('filters.draftsOnly') }] },
  ]
  const fetchRows = async (f: Record<string, string>, page: number, size: number) =>
    unwrapList<Row>(await get('/api/v1/admin/i18n/messages', { namespace: f.namespace, keyPrefix: f.keyPrefix, language: f.language, draftsOnly: f.draftsOnly, limit: size, offset: page * size }))
  const ref = (r: Row) => ({ namespace: r.namespace, key: r.key, language: r.language, variant: r.variant ?? undefined })
  const actions: ActionDef<Row>[] = [
    { id: 'edit', label: t('actions.edit'), title: t('actions.editTitle'), text: t('actions.editText'), confirmLabel: t('actions.save'), success: t('actions.saved'), reason: 'none', fields: [{ name: 'text', label: t('actions.text'), type: 'textarea', required: true, initial: (r) => String(r.draftText ?? r.text ?? '') }], run: (r, _x, v) => put('/api/v1/admin/i18n/messages', { ...ref(r), text: v.text, publish: false }) },
    { id: 'publish', label: t('actions.publish'), show: (r) => r.draftText !== null && r.draftText !== undefined, title: t('actions.publishTitle'), text: t('actions.publishText'), confirmLabel: t('actions.publish'), success: t('actions.published'), reason: 'none', run: (r) => post('/api/v1/admin/i18n/messages/publish', ref(r)) },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <ResourceList<Row>
        fetchRows={fetchRows}
        pageSize={40}
        filters={filters}
        actions={actions}
        headerExtra={({ reload }) => (
          <Button size="sm" variant="secondary" icon={<RefreshCcw size={13} />} onClick={async () => { await post('/api/v1/admin/i18n/cache/reload'); toast.success(t('cacheReloaded')); reload() }}>{t('reloadCache')}</Button>
        )}
        rowKey={(r, i) => `${r.namespace}.${r.key}.${r.language}.${r.variant ?? ''}.${i}`}
        detailTitle={(r) => `${r.namespace}.${r.key}`}
        detail={(r) => <History row={r} />}
        drawerWidth="max-w-2xl"
        columns={[
          { key: 'key', header: t('cols.key'), cell: (r) => <span className="font-adm-mono text-[12px]"><span className="text-adm-faint">{r.namespace}.</span>{r.key}</span> },
          { key: 'lang', header: t('cols.language'), cell: (r) => <Tag>{String(r.language).toUpperCase()}</Tag> },
          { key: 'text', header: t('cols.text'), cell: (r) => <span className="line-clamp-1 max-w-[380px] text-adm-mute">{r.text ?? '—'}</span> },
          { key: 'draft', header: t('cols.state'), hideBelow: 'md', cell: (r) => (r.draftText ? <Status value="DRAFT" /> : <Status value="PUBLISHED" />) },
          { key: 'updated', header: t('cols.updated'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.updatedAt, locale)}</span> },
        ]}
      />
    </>
  )
}
