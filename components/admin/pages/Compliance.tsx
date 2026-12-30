'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { AsyncBlock, SkeletonStats } from '../ui/States'
import { get, getText, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import { DATA_REQUEST_REASON_MIN, EXPORT_KINDS, dataRequestState, exportFileName, periodProblem } from '@/lib/admin/compliance'
import type { ExportKind } from '@/lib/admin/compliance'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import { Input } from '../ui/Field'
import { Notice, PageHeader, Panel } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>

function DataRequests() {
  const t = useTranslations('admin.compliance.requests')
  const locale = useLocale()
  const options = useStatusOptions(['PENDING', 'COMPLETED', 'REJECTED'])
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: 'PENDING' }]
  const open = (r: Row) => String(r.status).toUpperCase() === 'PENDING'
  const decide = (approve: boolean) => (r: Row, reason?: string) => post(`/api/v1/admin/data-requests/${r.id}/decision`, { approve, note: reason })
  const actions: ActionDef<Row>[] = [
    { id: 'approve', label: t('actions.approve'), show: open, title: t('actions.approveTitle'), text: t('actions.approveText'), confirmLabel: t('actions.approve'), success: t('actions.approveDone'), reason: 'required', reasonMin: DATA_REQUEST_REASON_MIN, run: decide(true) },
    { id: 'refuse', label: t('actions.refuse'), tone: 'danger', show: open, title: t('actions.refuseTitle'), text: t('actions.refuseText'), confirmLabel: t('actions.refuse'), success: t('actions.refuseDone'), reason: 'required', reasonMin: DATA_REQUEST_REASON_MIN, run: decide(false) },
  ]
  return (
    <ResourceList<Row>
      fetchRows={async (f) => unwrapList<Row>(await get('/api/v1/admin/data-requests', { status: f.status || undefined }))}
      pageSize={200}
      filters={filters}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      detailTitle={() => t('detail')}
      columns={[
        { key: 'person', header: t('cols.person'), cell: (r) => <Id value={r.userId} /> },
        { key: 'kind', header: t('cols.kind'), cell: (r) => <Tag>{t(`kinds.${String(r.kind).toUpperCase()}`)}</Tag> },
        { key: 'status', header: t('cols.status'), cell: (r) => (dataRequestState(r) === 'overdue' ? <Tag tone="bad">{t('overdue')}</Tag> : <Status value={r.status} />) },
        { key: 'due', header: t('cols.due'), cell: (r) => <span className="text-adm-mute">{formatDateTime(r.dueAt, locale)}</span> },
        { key: 'note', header: t('cols.note'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{r.decisionNote ?? '—'}</span> },
      ]}
    />
  )
}

function usePeriod() {
  const today = new Date().toISOString().slice(0, 10)
  const first = `${today.slice(0, 8)}01`
  const [from, setFrom] = useState(first)
  const [to, setTo] = useState(today)
  return { from, to, setFrom, setTo, problem: periodProblem(from, to) }
}

function Indicators() {
  const t = useTranslations('admin.compliance.indicators')
  const p = usePeriod()
  const [applied, setApplied] = useState<{ from: string; to: string }>()
  const q = useQuery(async () => (applied ? unwrap<Row>(await get('/api/v1/admin/indicators', { from: applied.from, to: applied.to })) : null), [applied?.from, applied?.to])
  const d = q.data
  const cell = (label: string, value: unknown) => (
    <div key={label}><p className="text-[12px] uppercase tracking-[0.1em] text-adm-faint">{label}</p><p className="tnum mt-1 text-[22px]">{String(value ?? '—')}</p></div>
  )
  return (
    <Panel title={t('title')} description={t('text')}>
      <div className="grid gap-4 sm:grid-cols-[180px_180px_auto] sm:items-end">
        <Input label={t('from')} type="date" value={p.from} onChange={(e) => p.setFrom(e.target.value)} />
        <Input label={t('to')} type="date" value={p.to} onChange={(e) => p.setTo(e.target.value)} error={p.problem ? t(`errors.${p.problem}`) : undefined} />
        <Button disabled={!!p.problem} onClick={() => setApplied({ from: p.from, to: p.to })}>{t('read')}</Button>
      </div>
      {applied && (
        <div className="mt-5">
          <AsyncBlock query={q} skeleton={<SkeletonStats />}>
            {() => d && (
              <div className="grid gap-4 sm:grid-cols-3">
                {Object.entries(d).filter(([k, v]) => k !== 'note' && (typeof v === 'number' || typeof v === 'string')).map(([k, v]) => cell(k, v))}
                {d.note && <div className="sm:col-span-3"><Notice tone="info">{String(d.note)}</Notice></div>}
              </div>
            )}
          </AsyncBlock>
        </div>
      )}
    </Panel>
  )
}

function Exports() {
  const t = useTranslations('admin.compliance.exports')
  const toast = useToast()
  const p = usePeriod()
  const [busy, setBusy] = useState<ExportKind>()
  async function download(kind: ExportKind) {
    setBusy(kind)
    try {
      const text = await getText(`/api/v1/admin/exports/${kind}.csv`, { from: p.from, to: p.to })
      const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url; a.download = exportFileName(kind, p.from, p.to); a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('failed'))
    } finally { setBusy(undefined) }
  }
  return (
    <Panel title={t('title')} description={t('text')}>
      <div className="grid gap-4 sm:grid-cols-[180px_180px] sm:items-end">
        <Input label={t('from')} type="date" value={p.from} onChange={(e) => p.setFrom(e.target.value)} />
        <Input label={t('to')} type="date" value={p.to} onChange={(e) => p.setTo(e.target.value)} error={p.problem ? t(`errors.${p.problem}`) : undefined} />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {EXPORT_KINDS.map((k) => (
          <Button key={k} variant="ghost" disabled={!!p.problem} loading={busy === k} onClick={() => download(k)}>{t(`kinds.${k}`)}</Button>
        ))}
      </div>
      <div className="mt-4"><Notice tone="info">{t('limit')}</Notice></div>
    </Panel>
  )
}

function LegalProfiles() {
  const t = useTranslations('admin.compliance.profiles')
  return (
    <ResourceList<Row>
      fetchRows={async () => unwrapList<Row>(await get('/api/v1/admin/legal-profiles'))}
      pageSize={200}
      rowKey={(r, i) => String(r.countryCode ?? i)}
      detailTitle={() => t('detail')}
      columns={[
        { key: 'country', header: t('cols.country'), cell: (r) => <span className="font-medium">{r.countryCode}</span> },
        { key: 'rate', header: t('cols.rate'), align: 'right', cell: (r) => <span className="tnum">{r.vatRatePercent ?? '—'} %</span> },
        { key: 'confirmed', header: t('cols.confirmed'), cell: (r) => (r.confirmed ? <Tag tone="ok">{t('yes')}</Tag> : <Tag tone="warn">{t('toConfirm')}</Tag>) },
        { key: 'footer', header: t('cols.footer'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{r.footerText ?? '—'}</span> },
      ]}
    />
  )
}

export default function Compliance() {
  const t = useTranslations('admin.compliance')
  const [tab, setTab] = useState('requests')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'requests', label: t('tabs.requests') }, { id: 'indicators', label: t('tabs.indicators') }, { id: 'exports', label: t('tabs.exports') }, { id: 'profiles', label: t('tabs.profiles') }]} />
        {tab === 'requests' && <DataRequests />}
        {tab === 'indicators' && <Indicators />}
        {tab === 'exports' && <Exports />}
        {tab === 'profiles' && <LegalProfiles />}
      </div>
    </>
  )
}
