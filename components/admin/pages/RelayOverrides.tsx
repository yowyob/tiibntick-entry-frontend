'use client'

import { useLocale, useTranslations } from 'next-intl'
import { get, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import UserName from '../chat/UserName'
import ResourceList from '../ResourceList'
import type { FilterDef } from '../ResourceList'
import { DescriptionList, Notice, PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Tag } from '../ui/Status'

type Row = Record<string, any>
const PAGE = 25

/** Décisions du personnel d'un relais qui sortent de la règle (relais fermé ou plein) : qui, pourquoi, quand. */
export default function RelayOverrides() {
  const t = useTranslations('admin.relayOverrides')
  const locale = useLocale()
  const filters: FilterDef[] = [{ key: 'relayId', label: t('cols.relay'), type: 'uuid' }]
  const kind = (k: unknown) => (k === 'CLOSED' || k === 'FULL' ? t(`kind.${k}`) : String(k ?? '—'))
  const operation = (o: unknown) => (o === 'DEPOSIT' || o === 'WITHDRAWAL' ? t(`operation.${o}`) : String(o ?? '—'))

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Notice tone="info">{t('note')}</Notice>
        <ResourceList<Row>
          pageSize={PAGE}
          filters={filters}
          fetchRows={async (f, page, size) => {
            const rows = unwrapList<Row>(await get('/api/v1/geo/relay-overrides', { ...(f.relayId ? { relayId: f.relayId } : {}), limit: 200 }))
            return rows.slice(page * size, (page + 1) * size)
          }}
          rowKey={(r, i) => String(r.id ?? i)}
          detailTitle={() => t('detail')}
          empty={<p className="px-6 py-12 text-center text-[13.5px] text-adm-mute">{t('empty')}</p>}
          detail={(r) => (
            <DescriptionList
              items={[
                { label: t('cols.when'), value: formatDateTime(r.createdAt, locale) },
                { label: t('cols.kind'), value: kind(r.kind) },
                { label: t('cols.operation'), value: operation(r.operation) },
                { label: t('cols.relay'), value: <Id value={r.relayId} full className="break-all" /> },
                { label: t('cols.by'), value: r.actorId ? <UserName id={r.actorId} /> : '—' },
                { label: t('cols.reason'), value: r.reason },
              ]}
            />
          )}
          columns={[
            { key: 'when', header: t('cols.when'), cell: (r) => <span className="whitespace-nowrap text-adm-mute">{formatDateTime(r.createdAt, locale)}</span> },
            { key: 'kind', header: t('cols.kind'), cell: (r) => <Tag tone="warn">{kind(r.kind)}</Tag> },
            { key: 'operation', header: t('cols.operation'), hideBelow: 'md', cell: (r) => operation(r.operation) },
            { key: 'relay', header: t('cols.relay'), hideBelow: 'md', cell: (r) => <Id value={r.relayId} /> },
            { key: 'by', header: t('cols.by'), hideBelow: 'lg', cell: (r) => (r.actorId ? <UserName id={r.actorId} /> : '—') },
            { key: 'reason', header: t('cols.reason'), cell: (r) => <span className="line-clamp-2 max-w-[28ch] text-[13px]">{r.reason}</span> },
          ]}
        />
      </div>
    </>
  )
}
