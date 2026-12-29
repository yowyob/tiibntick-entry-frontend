'use client'

import { AsyncBlock, SkeletonLines } from '../ui/States'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, post, put, unwrap, unwrapList } from '@/lib/admin/client/api'
import { everyTenant } from '@/lib/admin/client/every-tenant'
import { formatDateTime, formatMoney, hoursSince } from '@/lib/admin/client/format'
import { useAdminSession } from '@/lib/admin/client/use-admin-session'
import { useQuery } from '@/lib/admin/client/use-query'
import CaseBoard from '../cases/CaseBoard'
import { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import { Notice, PageHeader, Skeleton } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DISPUTE_STATUS = ['OPEN', 'UNDER_REVIEW', 'MEDIATION', 'ESCALATED', 'PENDING_COMPENSATION', 'RESOLVED', 'CLOSED']
const INCIDENT_STATUS = ['PENDING_AGENCY_ASSIGNMENT', 'AGENCY_HANDLING', 'ESCALATED', 'PENDING_CONFIRMATION', 'AWAITING_HANDOVER', 'AUTO_RESOLUTION_FAILED', 'REPORTED', 'TRIAGED', 'RESOLVED', 'CLOSED', 'CANCELLED']
const PARTIES = ['SENDER', 'RECIPIENT', 'COURIER', 'PLATFORM', 'RELAY', 'AGENCY', 'NONE']
const OUTCOMES = ['RESUMED', 'FAILED', 'DISPUTE']
const pick = (r: Row, ...k: string[]) => k.map((x) => r[x]).find((v) => v !== undefined && v !== null)
const older = (key: string) => (a: Row, b: Row) => new Date(a[key] ?? 0).getTime() - new Date(b[key] ?? 0).getTime()
const HIGH = ['HIGH', 'URGENT', 'CRITICAL']

/** Pièces et échanges d'un litige : ce qu'il faut lire avant de trancher, et la vérification des pièces. */
function DisputeBody({ row, userId, onChange }: { row: Row; userId: string; onChange: () => void }) {
  const t = useTranslations('admin.disputes.disputes.body')
  const locale = useLocale()
  const toast = useToast()
  const q = useQuery(async () => unwrap<Row>(await get(`/api/v1/disputes/${row.id}`)), [row.id])
  const [busy, setBusy] = useState<string>()
  if (!q.data) return <AsyncBlock query={q} skeleton={<SkeletonLines lines={5} />}>{() => null}</AsyncBlock>
  const d = q.data
  const evidences: Row[] = Array.isArray(d.evidences) ? d.evidences : []
  const comments: Row[] = Array.isArray(d.comments) ? d.comments : []
  async function verify(e: Row) {
    setBusy(String(e.id))
    try {
      await put(`/api/v1/disputes/${row.id}/evidences/${e.id}/verify`, { mediatorId: userId })
      toast.success(t('verified'))
      q.reload()
      onChange()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(undefined)
    }
  }
  return (
    <div className="space-y-6">
      {d.description && (
        <section>
          <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('description')}</h3>
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-adm-ink">{d.description}</p>
        </section>
      )}
      <section>
        <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('evidences', { n: evidences.length })}</h3>
        {evidences.length === 0 ? (
          <p className="text-[13px] text-adm-faint">{t('noEvidence')}</p>
        ) : (
          <ul className="divide-y divide-adm-hair rounded-xl border border-adm-line">
            {evidences.map((e) => (
              <li key={String(e.id)} className="flex items-start justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-adm-ink">{e.type ?? t('evidence')}</p>
                  {e.description && <p className="mt-0.5 text-[13px] text-adm-mute">{e.description}</p>}
                  <p className="mt-1 text-[12px] text-adm-faint">{e.submitterType} · {formatDateTime(e.submittedAt, locale)}</p>
                </div>
                {e.verified ? <Status value="VERIFIED" /> : <Button write size="sm" loading={busy === String(e.id)} onClick={() => verify(e)}>{t('verify')}</Button>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {comments.length > 0 && (
        <section>
          <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('comments', { n: comments.length })}</h3>
          <ul className="space-y-2">
            {comments.map((c, i) => (
              <li key={String(c.id ?? i)} className="rounded-lg bg-adm-sunken/60 px-3.5 py-2.5 text-[13px] text-adm-ink">
                {c.content ?? c.text ?? c.message}
                <span className="mt-1 block text-[11.5px] text-adm-faint">{formatDateTime(c.createdAt, locale)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function DisputeBoard({ userId, tenantId, setCount }: { userId: string; tenantId?: string; setCount: (n: number) => void }) {
  const t = useTranslations('admin.disputes.disputes')
  const common = useTranslations('admin.disputes')
  const locale = useLocale()
  const options = useStatusOptions(DISPUTE_STATUS)
  options[0] = { value: '', label: t('filters.open') }
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: '' }]
  const open = (r: Row) => !['RESOLVED', 'CLOSED'].includes(String(r.status).toUpperCase())
  const actions: ActionDef<Row>[] = [
    { id: 'start', label: t('actions.start'), show: (r) => open(r) && !['MEDIATION', 'ESCALATED'].includes(String(r.status).toUpperCase()), title: t('actions.startTitle'), text: t('actions.startText'), confirmLabel: t('actions.start'), success: t('actions.startDone'), reason: 'none', run: (r) => post(`/api/v1/disputes/${r.id}/mediation/start`) },
    {
      id: 'rule', label: t('actions.rule'), show: open, title: t('actions.ruleTitle'), text: t('actions.ruleText'), confirmLabel: t('actions.rule'), success: t('actions.ruleDone'), reason: 'none',
      fields: [
        { name: 'resolutionType', label: t('actions.resolutionType'), required: true, placeholder: 'FULL_REFUND' },
        { name: 'responsibleParty', label: common('party'), required: true, placeholder: PARTIES.join(' · '), hint: common('partyHint') },
        { name: 'summary', label: t('actions.summary'), type: 'textarea', required: true },
        { name: 'compensationAmount', label: t('actions.amount'), type: 'number' },
        { name: 'compensationCurrency', label: t('actions.currency'), placeholder: 'XAF' },
        { name: 'beneficiaryId', label: t('actions.beneficiary'), hint: t('actions.beneficiaryHint'), type: 'uuid', picker: { kind: 'user' } },
      ],
      run: (r, _x, v) => post(`/api/v1/disputes/${r.id}/mediation/rule`, { resolutionType: v.resolutionType, responsibleParty: v.responsibleParty.trim().toUpperCase(), summary: v.summary, mediatorId: userId, compensationRequired: !!v.compensationAmount, compensationAmount: v.compensationAmount ? Number(v.compensationAmount) : undefined, compensationCurrency: v.compensationCurrency || undefined, beneficiaryId: v.beneficiaryId || undefined }),
    },
    { id: 'escalate', label: t('actions.escalate'), show: open, title: t('actions.escalateTitle'), text: t('actions.escalateText'), confirmLabel: t('actions.escalate'), success: t('actions.escalateDone'), reason: 'required', run: (r, reason) => post(`/api/v1/disputes/${r.id}/mediation/escalate`, { escalatedBy: userId, reason }) },
    { id: 'pay', label: t('actions.pay'), show: (r) => String(r.status).toUpperCase() === 'PENDING_COMPENSATION', title: t('actions.payTitle'), text: t('actions.payText'), confirmLabel: t('actions.pay'), success: t('actions.payDone'), reason: 'none', run: (r) => post(`/api/v1/disputes/${r.id}/compensation/pay`) },
    {
      id: 'record', label: t('actions.record'), show: (r) => String(r.status).toUpperCase() === 'PENDING_COMPENSATION', title: t('actions.recordTitle'), text: t('actions.recordText'), confirmLabel: t('actions.record'), success: t('actions.recordDone'), reason: 'required',
      fields: [{ name: 'paymentReference', label: t('actions.paymentReference'), required: true }],
      run: (r, _x, v) => post(`/api/v1/disputes/${r.id}/compensation`, { paymentReference: v.paymentReference }),
    },
    { id: 'close', label: t('actions.close'), tone: 'danger', show: (r) => open(r) && String(r.status).toUpperCase() !== 'PENDING_COMPENSATION', title: t('actions.closeTitle'), text: t('actions.closeText'), confirmLabel: t('actions.close'), success: t('actions.closeDone'), reason: 'required', run: (r, reason) => post(`/api/v1/disputes/${r.id}/close`, { closureType: 'ADMINISTRATIVE_CLOSURE', summary: reason, closedBy: userId }) },
  ]
  // Le Core ne lit et ne tranche un litige que dans l'espace de la session : ailleurs, la fiche reste en consultation.
  const foreign = (r: Row) => !!tenantId && !!r.tenantId && String(r.tenantId) !== tenantId
  const ownActions = actions.map((a) => ({ ...a, show: (r: Row) => !foreign(r) && (a.show?.(r) ?? true) }))
  return (
    <CaseBoard<Row>
      serverSearch
      fetchRows={(values, page, size) => everyTenant('/api/v1/admin/disputes', { ...values, page, size }, async () => unwrapList<Row>(await get('/api/v1/disputes', { ...values, page, size })))}
      paginate
      filters={filters}
      clientFilter={(r, f) => !!f.status || open(r)}
      sort={(a, b) => (HIGH.includes(String(b.priority).toUpperCase()) ? 1 : 0) - (HIGH.includes(String(a.priority).toUpperCase()) ? 1 : 0) || older('filedAt')(a, b)}
      onLoaded={(rows) => setCount(rows.length)}
      actions={ownActions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      drawerWidth="max-w-2xl"
      caseTitle={(r) => String(pick(r, 'reference', 'referenceCode') ?? t('detail'))}
      card={(r) => ({
        title: String(pick(r, 'cause', 'category') ?? pick(r, 'reference', 'referenceCode') ?? t('detail')),
        subtitle: [pick(r, 'reference', 'referenceCode'), r.trackingCode].filter(Boolean).join(' · '),
        status: r.status,
        since: pick(r, 'filedAt', 'createdAt'),
        tone: HIGH.includes(String(r.priority).toUpperCase()) ? 'bad' : r.deadline && new Date(r.deadline).getTime() < Date.now() && open(r) ? 'warn' : 'neutral',
        meta: [
          { label: t('cols.category'), value: r.category ? <Tag>{r.category}</Tag> : '—' },
          { label: t('cols.priority'), value: r.priority ?? '—' },
          { label: t('cols.evidence'), value: r.evidenceCount ?? '—' },
          { label: t('cols.deadline'), value: r.deadline ? formatDateTime(r.deadline, locale) : '—' },
        ],
      })}
      summary={(r) => [
        { label: t('cols.status'), value: <Status value={r.status} /> },
        { label: t('cols.category'), value: r.category ?? '—' },
        { label: t('cols.priority'), value: r.priority ?? '—' },
        { label: t('cols.claimant'), value: <Id value={r.claimantId} /> },
        { label: t('cols.respondent'), value: <Id value={r.respondentId} /> },
        { label: t('cols.created'), value: formatDateTime(pick(r, 'filedAt', 'createdAt'), locale) },
        ...(r.amount || r.claimedAmount ? [{ label: t('cols.amount'), value: formatMoney(pick(r, 'claimedAmount', 'amount'), r.currency, locale) }] : []),
      ]}
      caseBody={(r, api) =>
        foreign(r) ? (
          <Notice tone="info" title={t('foreign.title')}>
            {t('foreign.text')}
          </Notice>
        ) : (
          <DisputeBody row={r} userId={userId} onChange={api.reload} />
        )
      }
      lookup={{
        label: t('lookup'),
        picker: 'dispute',
        placeholder: 'UUID / DSP-…',
        find: async (v) => unwrap<Row>(await get(UUID.test(v) ? `/api/v1/disputes/${v}` : `/api/v1/disputes/by-reference/${encodeURIComponent(v)}`)),
      }}
    />
  )
}

/** Historique d'un incident, pour décider en connaissance de cause. */
function IncidentBody({ row }: { row: Row }) {
  const t = useTranslations('admin.disputes.incidents.body')
  const locale = useLocale()
  const q = useQuery(async () => unwrapList<Row>(await get(`/api/v1/incidents/${row.id}/timeline`)), [row.id])
  return (
    <div className="space-y-6">
      {row.description && (
        <section>
          <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('description')}</h3>
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-adm-ink">{row.description}</p>
        </section>
      )}
      <section>
        <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('timeline')}</h3>
        {!q.data ? (
          <AsyncBlock query={q} skeleton={<SkeletonLines lines={3} />}>{() => null}</AsyncBlock>
        ) : q.data.length === 0 ? (
          <p className="text-[13px] text-adm-faint">{t('noEvents')}</p>
        ) : (
          <ol className="space-y-2.5 border-l border-adm-line pl-4">
            {(q.data ?? []).map((e, i) => (
              <li key={String(e.id ?? i)} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-adm-accent" aria-hidden />
                <p className="text-[13.5px] text-adm-ink">{e.eventType ?? e.type ?? e.action ?? '—'}</p>
                <p className="text-[12px] text-adm-faint">{formatDateTime(e.occurredAt ?? e.createdAt, locale)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function IncidentBoard({ userId, tenantId, setCount }: { userId: string; tenantId: string; setCount: (n: number) => void }) {
  const t = useTranslations('admin.disputes.incidents')
  const common = useTranslations('admin.disputes')
  const options = useStatusOptions(INCIDENT_STATUS)
  const locale = useLocale()
  options.shift()
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: 'PENDING_AGENCY_ASSIGNMENT' }]
  const open = (r: Row) => !['RESOLVED', 'CLOSED', 'CANCELLED'].includes(String(r.status).toUpperCase())
  const actions: ActionDef<Row>[] = [
    { id: 'handle', label: t('actions.handle'), show: (r) => ['PENDING_AGENCY_ASSIGNMENT', 'REPORTED', 'TRIAGED', 'AUTO_RESOLUTION_FAILED'].includes(String(r.status).toUpperCase()), title: t('actions.handleTitle'), text: t('actions.handleText'), confirmLabel: t('actions.handle'), success: t('actions.handleDone'), reason: 'none', run: (r) => post(`/api/v1/incidents/${r.id}/agency/handle`, undefined, { initiatedByActorId: userId, assignedToActorId: userId, agencyId: r.agencyId || undefined }) },
    {
      id: 'assign', label: t('actions.assign'), show: open, title: t('actions.assignTitle'), text: t('actions.assignText'), confirmLabel: t('actions.assign'), success: t('actions.assignDone'), reason: 'none',
      fields: [
        { name: 'replacementAgencyId', label: t('actions.agencyId'), required: true, type: 'uuid', picker: { kind: 'agency' }, initial: (r) => String(r.agencyId ?? '') },
        { name: 'replacementDriverId', label: t('actions.driverId'), required: true, type: 'uuid', picker: { kind: 'driver', scopeField: 'replacementAgencyId' } },
        { name: 'replacementVehicleId', label: t('actions.vehicleId'), required: true, type: 'uuid', picker: { kind: 'vehicle', scopeField: 'replacementAgencyId' } },
      ],
      run: (r, _x, v) => post(`/api/v1/incidents/${r.id}/handover/assign-driver`, { ...v, assignedByActorId: userId, manualAssignment: true }),
    },
    {
      id: 'resolve', label: t('actions.resolve'), show: open, title: t('actions.resolveTitle'), text: t('actions.resolveText'), confirmLabel: t('actions.resolve'), success: t('actions.resolveDone'), reason: 'required',
      fields: [
        { name: 'deliveryOutcome', label: t('actions.outcome'), required: true, placeholder: OUTCOMES.join(' · '), hint: t('actions.outcomeHint') },
        { name: 'responsibleParty', label: common('party'), required: true, placeholder: PARTIES.join(' · '), hint: common('partyHint') },
      ],
      run: (r, reason, v) => post(`/api/v1/incidents/${r.id}/resolve`, { resolvedByActorId: userId, resolutionMode: 'MANUAL_ADMIN_OVERRIDE', resolutionNotes: reason, deliveryOutcome: v.deliveryOutcome.trim().toUpperCase(), responsibleParty: v.responsibleParty.trim().toUpperCase() }),
    },
    { id: 'escalate', label: t('actions.escalate'), show: open, title: t('actions.escalateTitle'), text: t('actions.escalateText'), confirmLabel: t('actions.escalate'), success: t('actions.escalateDone'), reason: 'required', run: (r, reason) => post(`/api/v1/incidents/${r.id}/escalate`, { escalatedByActorId: userId, escalatedByRole: 'ADMIN_TIIBNTICK', targetRole: 'SUPPORT_AGENT', reason, triggerDispute: false }) },
    { id: 'cancel', label: t('actions.cancel'), tone: 'danger', show: open, title: t('actions.cancelTitle'), text: t('actions.cancelText'), confirmLabel: t('actions.cancel'), success: t('actions.cancelDone'), reason: 'required', run: (r, reason) => post(`/api/v1/incidents/${r.id}/cancel`, undefined, { cancelledByActorId: userId, reason }) },
  ]
  const severe = (r: Row) => ['HIGH', 'CRITICAL'].includes(String(r.severity).toUpperCase())
  return (
    <CaseBoard<Row>
      // Repli sur la route d'espace : le Core y exige le tenant, et ne liste sans « incident:manage » que les signalements de l'appelant.
      fixedQuery={{ tenantId }}
      serverSearch
      fetchRows={(values, page, size) => everyTenant('/api/v1/admin/incidents', { ...values, page, size }, async () => unwrapList<Row>(await get('/api/v1/incidents', { ...values, page, size, tenantId })))}
      paginate
      filters={filters}
      sort={older('reportedAt')}
      onLoaded={(rows) => setCount(rows.length)}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      drawerWidth="max-w-2xl"
      caseTitle={(r) => String(pick(r, 'referenceCode', 'reference') ?? t('detail'))}
      card={(r) => ({
        title: String(pick(r, 'type', 'category') ?? pick(r, 'referenceCode') ?? t('detail')).replace(/_/g, ' '),
        subtitle: r.description ?? pick(r, 'referenceCode', 'reference'),
        status: r.status,
        since: pick(r, 'reportedAt', 'createdAt'),
        tone: r.slaBreached || severe(r) ? 'bad' : r.blocking ? 'warn' : 'neutral',
        meta: [
          { label: t('cols.severity'), value: r.severity ?? '—' },
          { label: t('cols.blocking'), value: r.blocking ? t('yes') : t('no') },
          { label: t('cols.delivery'), value: r.trackingCode ?? <Id value={pick(r, 'deliveryId', 'missionId')} /> },
          { label: t('cols.created'), value: formatDateTime(pick(r, 'reportedAt', 'createdAt'), locale) },
        ],
      })}
      summary={(r) => [
        { label: t('cols.status'), value: <Status value={r.status} /> },
        { label: t('cols.type'), value: r.type ?? '—' },
        { label: t('cols.severity'), value: r.severity ?? '—' },
        { label: t('cols.blocking'), value: r.blocking ? t('yes') : t('no') },
        { label: t('cols.delivery'), value: r.trackingCode ?? <Id value={pick(r, 'deliveryId', 'missionId')} /> },
        { label: t('cols.created'), value: formatDateTime(pick(r, 'reportedAt', 'createdAt'), locale) },
      ]}
      caseBody={(r) => <IncidentBody row={r} />}
      lookup={{
        label: t('lookup'),
        picker: 'incident',
        placeholder: 'UUID / INC-…',
        find: async (v) => unwrap<Row>(await get(UUID.test(v) ? `/api/v1/incidents/${v}` : `/api/v1/incidents/ref/${encodeURIComponent(v)}`)),
      }}
    />
  )
}

export default function Disputes() {
  const t = useTranslations('admin.disputes')
  const me = useAdminSession()
  const [tab, setTab] = useState('incidents')
  const [counts, setCounts] = useState<{ incidents?: number; disputes?: number }>({})
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'incidents', label: t('tabs.incidents'), count: counts.incidents }, { id: 'disputes', label: t('tabs.disputes'), count: counts.disputes }]} />
        {!me ? (
          <Skeleton className="h-40" />
        ) : (
          <>
            <div hidden={tab !== 'incidents'}>
              {me.tenantId ? <IncidentBoard userId={me.id} tenantId={me.tenantId} setCount={(n) => setCounts((c) => ({ ...c, incidents: n }))} /> : <Notice tone="warn">{t('noTenant')}</Notice>}
            </div>
            <div hidden={tab !== 'disputes'}>
              <DisputeBoard userId={me.id} tenantId={me.tenantId} setCount={(n) => setCounts((c) => ({ ...c, disputes: n }))} />
            </div>
          </>
        )}
      </div>
    </>
  )
}
