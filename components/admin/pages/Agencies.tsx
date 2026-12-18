'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, patch, post, unwrapList } from '@/lib/admin/client/api'
import { allAgencies } from '@/lib/admin/client/every-tenant'
import { formatDateTime, hoursSince } from '@/lib/admin/client/format'
import { useAdminSession } from '@/lib/admin/client/use-admin-session'
import CaseBoard from '../cases/CaseBoard'
import IdActions from '../IdActions'
import type { IdAction } from '../IdActions'
import ResourceList from '../ResourceList'
import type { ActionDef } from '../ResourceList'
import { Notice, PageHeader, Skeleton } from '../ui/Layout'
import { Status } from '../ui/Status'
import Tabs from '../ui/Tabs'
import type { PickerKind } from '../pickers/types'

type Row = Record<string, any>
const DECIDED = ['APPROVED', 'REJECTED', 'ACTIVE', 'PROVISIONED']
const reg = (tenant: string) => `/api/v1/tenants/${tenant}/agency-registry`
const byAge = (key: string) => (a: Row, b: Row) => new Date(a[key] ?? 0).getTime() - new Date(b[key] ?? 0).getTime()

/** Demandes d'inscription d'agences : une carte par demande, la décision dans la fiche. */
function Requests({ tenant }: { tenant: string }) {
  const t = useTranslations('admin.agencies')
  const locale = useLocale()
  const open = (r: Row) => !DECIDED.includes(String(r.applicationStatus).toUpperCase())
  const where = (r: Row) => reg(String(r.tenantId ?? tenant))
  const actions: ActionDef<Row>[] = [
    { id: 'approve', label: t('actions.approve'), show: open, title: t('actions.approveTitle'), text: t('actions.approveText'), confirmLabel: t('actions.approve'), success: t('actions.approveDone'), reason: 'none', run: (r) => patch(`${where(r)}/admin/onboarding/requests/${r.agencyId}/approve`) },
    { id: 'reject', label: t('actions.reject'), tone: 'danger', show: open, title: t('actions.rejectTitle'), text: t('actions.rejectText'), confirmLabel: t('actions.reject'), success: t('actions.rejectDone'), reason: 'required', run: (r, reason) => patch(`${where(r)}/admin/onboarding/requests/${r.agencyId}/reject`, { reason }) },
  ]
  return (
    <div className="space-y-4">
      <Notice tone="info">{t('note')}</Notice>
      <CaseBoard<Row>
        path={`${reg(tenant)}/admin/onboarding/requests`}
        sort={byAge('submittedAt')}
        actions={actions}
        rowKey={(r) => String(r.applicationId ?? r.agencyId)}
        emptyTitle={t('queue.emptyTitle')}
        emptyText={t('queue.emptyText')}
        caseTitle={(r) => r.agencyName ?? t('detail')}
        card={(r) => ({
          title: r.agencyName ?? '—',
          subtitle: [r.ownerName, r.ownerEmail].filter(Boolean).join(' · '),
          status: r.applicationStatus,
          since: r.submittedAt,
          tone: open(r) && hoursSince(r.submittedAt) > 72 ? 'warn' : 'neutral',
          meta: [
            { label: t('cols.agencyStatus'), value: <Status value={r.agencyStatus} /> },
            { label: t('cols.identity'), value: r.kernelIdentityReady ? t('identityReady') : t('identityPending') },
            { label: t('cols.submitted'), value: formatDateTime(r.submittedAt, locale) },
          ],
        })}
        summary={(r) => [
          { label: t('cols.owner'), value: [r.ownerName, r.ownerEmail].filter(Boolean).join(' · ') || '—' },
          { label: t('cols.application'), value: <Status value={r.applicationStatus} /> },
          { label: t('cols.agencyStatus'), value: <Status value={r.agencyStatus} /> },
          { label: t('cols.identity'), value: <Status value={r.kernelIdentityReady ? 'TRUE' : 'FALSE'} label={r.kernelIdentityReady ? t('identityReady') : t('identityPending')} tone={r.kernelIdentityReady ? 'ok' : 'warn'} /> },
          { label: t('cols.submitted'), value: formatDateTime(r.submittedAt, locale) },
        ]}
      />
    </div>
  )
}

/** Tout ce qui se traite à l'intérieur d'une agence, sans saisir d'identifiant. */
function AgencyCase({ agency, tenant }: { agency: Row; tenant: string }) {
  const t = useTranslations('admin.agencies.case')
  const locale = useLocale()
  const [tab, setTab] = useState('intake')
  const where = reg(String(agency.tenantId ?? tenant))
  const base = `${where}/agencies/${agency.id}`
  const list = (path: string) => async () => unwrapList<Row>(await get(path))

  const intakeActions: ActionDef<Row>[] = [
    {
      id: 'approve', label: t('intake.approve'), show: (r) => String(r.status).toUpperCase() === 'PENDING', title: t('intake.approveTitle'), text: t('intake.approveText'), confirmLabel: t('intake.approve'), success: t('intake.approveDone'), reason: 'none',
      fields: [{ name: 'delivererId', label: t('intake.delivererId'), type: 'uuid', picker: { kind: 'deliverer', scopeValue: String(agency.id) } }, { name: 'vehicleId', label: t('intake.vehicleId'), type: 'uuid', picker: { kind: 'noList' } }, { name: 'targetHubId', label: t('intake.targetHubId'), type: 'uuid', picker: { kind: 'hub', scopeValue: String(agency.id) } }],
      run: (r, _x, v) => post(`${where}/intake-requests/${r.id}/approve`, { delivererId: v.delivererId || undefined, vehicleId: v.vehicleId || undefined, targetHubId: v.targetHubId || undefined }),
    },
    { id: 'reject', label: t('intake.reject'), tone: 'danger', show: (r) => String(r.status).toUpperCase() === 'PENDING', title: t('intake.rejectTitle'), text: t('intake.rejectText'), confirmLabel: t('intake.reject'), success: t('intake.rejectDone'), reason: 'required', run: (r, reason) => post(`${where}/intake-requests/${r.id}/reject`, { reason }) },
  ]
  const delivererActions: ActionDef<Row>[] = [
    { id: 'suspend', label: t('deliverers.suspend'), tone: 'danger', show: (r) => String(r.status).toUpperCase() !== 'SUSPENDED', title: t('deliverers.suspendTitle'), text: t('deliverers.suspendText'), confirmLabel: t('deliverers.suspend'), success: t('deliverers.suspendDone'), reason: 'none', run: (r) => patch(`${where}/deliverers/${r.id}/suspend`) },
    { id: 'reactivate', label: t('deliverers.reactivate'), show: (r) => String(r.status).toUpperCase() === 'SUSPENDED', title: t('deliverers.reactivateTitle'), text: t('deliverers.reactivateText'), confirmLabel: t('deliverers.reactivate'), success: t('deliverers.reactivateDone'), reason: 'none', run: (r) => patch(`${where}/deliverers/${r.id}/reactivate`) },
  ]
  const staffActions: ActionDef<Row>[] = [
    { id: 'suspend', label: t('staff.suspend'), tone: 'danger', show: (r) => String(r.status).toUpperCase() !== 'SUSPENDED', title: t('staff.suspendTitle'), text: t('staff.suspendText'), confirmLabel: t('staff.suspend'), success: t('staff.suspendDone'), reason: 'none', run: (r) => patch(`${where}/staff/${r.id}/suspend`) },
    { id: 'reactivate', label: t('staff.reactivate'), show: (r) => String(r.status).toUpperCase() === 'SUSPENDED', title: t('staff.reactivateTitle'), text: t('staff.reactivateText'), confirmLabel: t('staff.reactivate'), success: t('staff.reactivateDone'), reason: 'none', run: (r) => patch(`${where}/staff/${r.id}/reactivate`) },
  ]

  return (
    <div className="space-y-4">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'intake', label: t('tabs.intake') }, { id: 'deliverers', label: t('tabs.deliverers') }, { id: 'staff', label: t('tabs.staff') }, { id: 'incidents', label: t('tabs.incidents') }]} />
      {tab === 'intake' && (
        <CaseBoard<Row>
          key="intake"
          fetchRows={list(`${base}/intake-requests`)}
          sort={byAge('createdAt')}
          actions={intakeActions}
          rowKey={(r) => String(r.id)}
          emptyTitle={t('intake.emptyTitle')}
          emptyText={t('intake.emptyText')}
          drawerWidth="max-w-xl"
          caseTitle={(r) => r.referenceCode ?? t('intake.detail')}
          card={(r) => ({
            title: `${r.senderName ?? '—'} → ${r.recipientName ?? '—'}`,
            subtitle: r.deliveryAddress,
            status: r.status,
            since: r.createdAt,
            meta: [
              { label: t('intake.mode'), value: r.deliveryMode ?? '—' },
              { label: t('intake.branch'), value: r.branchName ?? '—' },
              { label: t('intake.reference'), value: r.referenceCode ?? '—' },
            ],
          })}
        />
      )}
      {tab === 'deliverers' && (
        <ResourceList<Row>
          key="deliverers"
          fetchRows={list(`${base}/deliverers`)}
          paginate={false}
          actions={delivererActions}
          rowKey={(r) => String(r.id)}
          detailTitle={(r) => r.phone ?? t('deliverers.detail')}
          columns={[
            { key: 'phone', header: t('deliverers.phone'), cell: (r) => <span className="font-medium">{r.phone ?? '—'}</span> },
            { key: 'status', header: t('deliverers.status'), cell: (r) => <Status value={r.status} /> },
            { key: 'joined', header: t('deliverers.joined'), hideBelow: 'md', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.joinedAt, locale)}</span> },
          ]}
        />
      )}
      {tab === 'staff' && (
        <ResourceList<Row>
          key="staff"
          fetchRows={list(`${base}/staff`)}
          paginate={false}
          actions={staffActions}
          rowKey={(r) => String(r.id)}
          detailTitle={(r) => r.fullName ?? t('staff.detail')}
          columns={[
            { key: 'name', header: t('staff.name'), cell: (r) => <span className="font-medium">{r.fullName ?? '—'}</span> },
            { key: 'role', header: t('staff.role'), hideBelow: 'md', cell: (r) => <span className="text-adm-mute">{r.role ?? '—'}</span> },
            { key: 'status', header: t('staff.status'), cell: (r) => <Status value={r.status} /> },
          ]}
        />
      )}
      {tab === 'incidents' && (
        <ResourceList<Row>
          key="incidents"
          fetchRows={list(`${base}/incidents`)}
          paginate={false}
          rowKey={(r) => String(r.id)}
          detailTitle={(r) => r.referenceCode ?? t('incidents.detail')}
          columns={[
            { key: 'ref', header: t('incidents.reference'), cell: (r) => <span className="font-adm-mono text-[12.5px] font-medium">{r.referenceCode ?? '—'}</span> },
            { key: 'status', header: t('incidents.status'), cell: (r) => <Status value={r.status} /> },
            { key: 'type', header: t('incidents.type'), hideBelow: 'md', cell: (r) => <span className="text-adm-mute">{r.type ?? '—'}</span> },
            { key: 'at', header: t('incidents.at'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.reportedAt, locale)}</span> },
          ]}
        />
      )}
    </div>
  )
}

/** Les agences du tenant : on ouvre une agence pour traiter ses demandes, ses livreurs, son personnel. */
function AgencyRegistry({ tenant }: { tenant: string }) {
  const t = useTranslations('admin.agencies.registry')
  const locale = useLocale()
  const where = (r: Row) => reg(String(r.tenantId ?? tenant))
  const actions: ActionDef<Row>[] = [
    { id: 'suspend', label: t('actions.suspend'), tone: 'danger', show: (r) => String(r.status).toUpperCase() === 'ACTIVE', title: t('actions.suspendTitle'), text: t('actions.suspendText'), confirmLabel: t('actions.suspend'), success: t('actions.suspendDone'), reason: 'required', run: (r, reason) => patch(`${where(r)}/agencies/${r.id}/suspend`, undefined, { reason }) },
    { id: 'sync', label: t('actions.sync'), title: t('actions.syncTitle'), text: t('actions.syncText'), confirmLabel: t('actions.sync'), success: t('actions.syncDone'), reason: 'none', run: (r) => post(`${where(r)}/agencies/${r.id}/sync-platform-core`) },
    { id: 'ensureOrg', label: t('actions.ensureOrg'), title: t('actions.ensureOrgTitle'), text: t('actions.ensureOrgText'), confirmLabel: t('actions.ensureOrg'), success: t('actions.ensureOrgDone'), reason: 'none', run: (r) => post(`${where(r)}/agencies/${r.id}/ensure-kernel-organization`) },
    { id: 'activate', label: t('actions.activate'), show: (r) => String(r.status).toUpperCase() !== 'ACTIVE', title: t('actions.activateTitle'), text: t('actions.activateText'), confirmLabel: t('actions.activate'), success: t('actions.activateDone'), reason: 'none', run: (r) => patch(`${where(r)}/agencies/${r.id}/activate`) },
  ]
  return (
    <CaseBoard<Row>
      fetchRows={() => allAgencies(tenant)}
      fixedQuery={{ tenant }}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      countLabel={(n) => t('count', { n })}
      drawerWidth="max-w-3xl"
      caseTitle={(r) => r.name ?? t('detail')}
      card={(r) => ({
        title: r.name ?? r.agencyCode ?? '—',
        subtitle: [r.agencyCode, r.type].filter(Boolean).join(' · '),
        status: r.status,
        since: r.createdAt,
        tone: String(r.status).toUpperCase() === 'SUSPENDED' ? 'bad' : 'neutral',
        meta: [
          { label: t('cols.contact'), value: r.contactEmail ?? r.contactPhone ?? '—' },
          { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      summary={(r) => [
        { label: t('cols.status'), value: <Status value={r.status} /> },
        { label: t('cols.contact'), value: [r.contactEmail, r.contactPhone].filter(Boolean).join(' · ') || '—' },
        { label: t('cols.registration'), value: r.registrationNumber ?? '—' },
        { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
      ]}
      caseBody={(r) => <AgencyCase agency={r} tenant={String(r.tenantId ?? tenant)} />}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'agency', find: async (id) => { const j: any = await get(`${reg(tenant)}/agencies/${id}`); return (j?.data ?? j) as Row } }}
    />
  )
}

/** Entrée directe par identifiant : toujours disponible, pour un cas hors file. */
function ById({ tenant }: { tenant: string }) {
  const t = useTranslations('admin.agencies.byId')
  const tenantField = { name: 'tenantId', label: t('tenantId'), kind: 'uuid' as const, required: true, initial: tenant, hint: t('tenantHint'), picker: { kind: 'tenant' as const } }
  const uuid = (name: string, label: string, kind: PickerKind = 'noList', scopeField?: string) => ({ name, label, kind: 'uuid' as const, required: true, picker: { kind, scopeField } })
  const actions: IdAction[] = [
    { id: 'intake-approve', title: t('intakeApprove.title'), text: t('intakeApprove.text'), confirmLabel: t('intakeApprove.confirm'), success: t('intakeApprove.done'),
      fields: [tenantField, uuid('intakeId', t('intakeId'), 'intake'), { name: 'delivererId', label: t('delivererId'), kind: 'uuid', picker: { kind: 'deliverer' } }, { name: 'vehicleId', label: t('vehicleId'), kind: 'uuid', picker: { kind: 'vehicle' } }, { name: 'targetHubId', label: t('targetHubId'), kind: 'uuid', picker: { kind: 'hub' } }],
      run: (v) => post(`${reg(v.tenantId)}/intake-requests/${v.intakeId}/approve`, { delivererId: v.delivererId || undefined, vehicleId: v.vehicleId || undefined, targetHubId: v.targetHubId || undefined }) },
    { id: 'intake-reject', title: t('intakeReject.title'), text: t('intakeReject.text'), confirmLabel: t('intakeReject.confirm'), tone: 'danger', reason: 'required', success: t('intakeReject.done'),
      fields: [tenantField, uuid('intakeId', t('intakeId'), 'intake')], run: (v, reason) => post(`${reg(v.tenantId)}/intake-requests/${v.intakeId}/reject`, { reason }) },
    { id: 'deliverer-suspend', title: t('delivererSuspend.title'), text: t('delivererSuspend.text'), confirmLabel: t('delivererSuspend.confirm'), tone: 'danger', success: t('delivererSuspend.done'),
      fields: [tenantField, uuid('delivererId', t('delivererId'), 'deliverer')], run: (v) => patch(`${reg(v.tenantId)}/deliverers/${v.delivererId}/suspend`) },
    { id: 'deliverer-reactivate', title: t('delivererReactivate.title'), text: t('delivererReactivate.text'), confirmLabel: t('delivererReactivate.confirm'), success: t('delivererReactivate.done'),
      fields: [tenantField, uuid('delivererId', t('delivererId'), 'deliverer')], run: (v) => patch(`${reg(v.tenantId)}/deliverers/${v.delivererId}/reactivate`) },
    { id: 'staff-suspend', title: t('staffSuspend.title'), text: t('staffSuspend.text'), confirmLabel: t('staffSuspend.confirm'), tone: 'danger', success: t('staffSuspend.done'),
      fields: [tenantField, uuid('memberId', t('memberId'), 'staff')], run: (v) => patch(`${reg(v.tenantId)}/staff/${v.memberId}/suspend`) },
    { id: 'staff-reactivate', title: t('staffReactivate.title'), text: t('staffReactivate.text'), confirmLabel: t('staffReactivate.confirm'), success: t('staffReactivate.done'),
      fields: [tenantField, uuid('memberId', t('memberId'), 'staff')], run: (v) => patch(`${reg(v.tenantId)}/staff/${v.memberId}/reactivate`) },
  ]
  return <IdActions actions={actions} columns={3} />
}

export default function Agencies() {
  const t = useTranslations('admin.agencies')
  const me = useAdminSession()
  const [tab, setTab] = useState('requests')
  const tenant = me?.tenantId
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'requests', label: t('tabs.requests') }, { id: 'registry', label: t('tabs.registry') }, { id: 'byId', label: t('tabs.byId') }]} />
        {!me || !tenant ? (
          <Skeleton className="h-40" />
        ) : (
          <>
            {tab === 'requests' && <Requests tenant={tenant} />}
            {tab === 'registry' && <AgencyRegistry tenant={tenant} />}
            {tab === 'byId' && <ById tenant={tenant} />}
          </>
        )}
      </div>
    </>
  )
}
