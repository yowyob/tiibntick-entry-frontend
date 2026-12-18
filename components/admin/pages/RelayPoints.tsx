'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { patch, post, put } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber, hoursSince } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import QueueSplit from '../cases/QueueSplit'
import { get, unwrap } from '@/lib/admin/client/api'
import IdActions from '../IdActions'
import type { IdAction } from '../IdActions'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { Notice, PageHeader } from '../ui/Layout'
import { Status } from '../ui/Status'
import Tabs from '../ui/Tabs'
import RelayTools from '../relay/RelayTools'
import type { PickerKind } from '../pickers/types'

type Row = Record<string, any>
const STATUSES = ['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED', 'REVOKED']
const BASE = '/api/v1/admin/tnt-go-freelancer/relay-points'
const STATUS_ROUTE = (id: string) => `/api/v1/gofp/relay-point-profiles/${id}/status`

function RelayList() {
  const t = useTranslations('admin.relayPoints')
  const locale = useLocale()
  const options = useStatusOptions(STATUSES)
  const initial = useSearchParams().get('status') ?? ''
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: STATUSES.includes(initial) ? initial : '' }]

  const actions: ActionDef<Row>[] = [
    { id: 'approve', label: t('actions.approve'), show: (r) => r.status === 'PENDING', title: t('actions.approveTitle'), text: t('actions.approveText'), confirmLabel: t('actions.approve'), success: t('actions.approveDone'), reason: 'none', run: (r) => patch(STATUS_ROUTE(r.id), undefined, { status: 'APPROVED' }) },
    { id: 'reject', label: t('actions.reject'), tone: 'danger', show: (r) => r.status === 'PENDING', title: t('actions.rejectTitle'), text: t('actions.rejectText'), confirmLabel: t('actions.reject'), success: t('actions.rejectDone'), reason: 'required', run: (r, reason) => patch(STATUS_ROUTE(r.id), undefined, { status: 'REJECTED', reason }) },
    { id: 'suspend', label: t('actions.suspend'), show: (r) => r.status === 'APPROVED', title: t('actions.suspendTitle'), text: t('actions.suspendText'), confirmLabel: t('actions.suspend'), success: t('actions.suspendDone'), reason: 'none', run: (r) => put(`${BASE}/${r.id}/suspend`) },
    { id: 'activate', label: t('actions.activate'), show: (r) => r.status === 'SUSPENDED', title: t('actions.activateTitle'), text: t('actions.activateText'), confirmLabel: t('actions.activate'), success: t('actions.activateDone'), reason: 'none', run: (r) => put(`${BASE}/${r.id}/activate`) },
    { id: 'revoke', label: t('actions.revoke'), tone: 'danger', show: (r) => r.status === 'APPROVED' || r.status === 'SUSPENDED', title: t('actions.revokeTitle'), text: t('actions.revokeText'), confirmLabel: t('actions.revoke'), success: t('actions.revokeDone'), reason: 'required', run: (r, reason) => put(`${BASE}/${r.id}/revoke`, { reason }) },
  ]

  const byAge = (a: Row, b: Row) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
  const occupancy = (r: Row) => `${formatNumber(Number(r.parcelsHeld ?? 0), locale)} / ${r.parcelCapacity ? formatNumber(Number(r.parcelCapacity), locale) : '—'}`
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
      caseTitle={(r) => r.name ?? t('detail')}
      card={(r) => ({
        title: r.name ?? t('detail'),
        subtitle: [r.ownerFirstName, r.ownerLastName].filter(Boolean).join(' ') || r.ownerEmail,
        status: r.status,
        since: r.createdAt,
        tone: hoursSince(r.createdAt) > 48 ? 'warn' : 'neutral',
        meta: [
          { label: t('cols.occupancy'), value: occupancy(r) },
          { label: t('queue.owner'), value: r.ownerPhone ?? r.ownerEmail ?? '—' },
          { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      summary={(r) => [
        { label: t('cols.status'), value: <Status value={r.status} /> },
        { label: t('queue.owner'), value: [r.ownerFirstName, r.ownerLastName].filter(Boolean).join(' ') || '—' },
        { label: t('queue.contact'), value: [r.ownerEmail, r.ownerPhone].filter(Boolean).join(' · ') || '—' },
        { label: t('cols.occupancy'), value: occupancy(r) },
        { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
      ]}
      lookup={{ label: t('queue.lookup'), placeholder: 'UUID', picker: 'relayPoint', find: async (id) => unwrap<Row>(await get(`${BASE}/${id}`)) }}
    />
  )

  const all = (
        <ResourceList<Row>
          path={BASE}
          serverSearch
          filters={filters}
          actions={actions}
          rowKey={(r) => String(r.id)}
          detailTitle={(r) => r.name ?? t('detail')}
          columns={[
            { key: 'name', header: t('cols.name'), cell: (r) => <span className="font-medium">{r.name ?? '—'}</span> },
            { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
            {
              key: 'occupancy',
              header: t('cols.occupancy'),
              hideBelow: 'md',
              cell: (r) => {
                const cap = Number(r.parcelCapacity ?? 0)
                const held = Number(r.parcelsHeld ?? 0)
                const pct = cap > 0 ? Math.min(100, (held / cap) * 100) : 0
                return (
                  <div className="flex items-center gap-3">
                    <span className="tnum text-[13px]">{formatNumber(held, locale)} / {cap ? formatNumber(cap, locale) : '—'}</span>
                    <span className="h-[3px] w-16 overflow-hidden rounded-full bg-adm-hair"><span className="block h-full rounded-full bg-adm-ink/60" style={{ width: `${pct}%` }} /></span>
                  </div>
                )
              },
            },
            { key: 'deposits', header: t('cols.deposits'), hideBelow: 'lg', align: 'right', cell: (r) => <span className="tnum">{formatNumber(r.totalDeposits ?? 0, locale)}</span> },
            { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.createdAt, locale)}</span> },
          ]}
        />
  )

  return (
    <div className="space-y-5">
      <Notice tone="info">{t('autoApprove')}</Notice>
      <QueueSplit queueLabel={t('queue.tab')} allLabel={t('queue.all')} initial={initial && initial !== 'PENDING' ? 'all' : 'queue'} queue={queue} all={all} />
    </div>
  )
}

export default function RelayPoints() {
  const t = useTranslations('admin.relayPoints')
  const [tab, setTab] = useState('list')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'list', label: t('tabs.list') }, { id: 'tools', label: t('tabs.tools') }]} />
        {tab === 'list' ? <RelayList /> : <RelayTools />}
      </div>
    </>
  )
}
