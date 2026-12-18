'use client'

import { AsyncBlock } from '../ui/States'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, patch, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber } from '@/lib/admin/client/format'
import AgencyScope, { type AgencyCtx } from '../agency/AgencyScope'
import { act, type Row, type T } from '../agency/shared'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef } from '../cases/types'
import IdActions from '../IdActions'
import type { IdAction } from '../IdActions'
import { Id, JsonView } from '../ui/Misc'
import Tabs from '../ui/Tabs'
import { useQuery } from '@/lib/admin/client/use-query'

const geo = (tenant: string, hub: string) => `/api/v1/geo/tenants/${tenant}/hubs/${hub}`

/** L'agrément du hub du cœur (D-141) : approuver, rejeter, suspendre, réactiver, révoquer, corriger l'occupation. */
function decisions(t: T, tenant: (r: Row) => string, hub: (r: Row) => string): ActionDef<Row>[] {
  return [
    act(t, 'approve', (r) => post(`${geo(tenant(r), hub(r))}/approve`)),
    act(t, 'reject', (r, reason) => post(`${geo(tenant(r), hub(r))}/reject`, { reason }), { tone: 'danger', reason: 'required' }),
    act(t, 'suspend', (r, reason) => post(`${geo(tenant(r), hub(r))}/suspend`, reason ? { reason } : undefined), { tone: 'danger', reason: 'optional' }),
    act(t, 'reactivate', (r) => post(`${geo(tenant(r), hub(r))}/reactivate`)),
    act(t, 'revoke', (r, reason) => post(`${geo(tenant(r), hub(r))}/revoke`, { reason }), { tone: 'danger', reason: 'required' }),
    act(t, 'occupancy', (r, _x, v) => patch(`${geo(tenant(r), hub(r))}/occupancy`, undefined, { newOccupancy: Number(v.newOccupancy) }), {
      fields: [{ name: 'newOccupancy', label: t('actions.newOccupancy'), type: 'number', required: true, initial: (row) => String(row.currentOccupancy ?? 0) }],
    }),
  ]
}

function CoreHubInfo({ tenant, hub }: { tenant: string; hub: string }) {
  const t = useTranslations('admin.relayHubs')
  const q = useQuery(async () => unwrap<Row>(await get(geo(tenant, hub))), [tenant, hub])
  if (!q.data) return <AsyncBlock query={q}>{() => null}</AsyncBlock>
  return (
    <section className="space-y-2">
      <h3 className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('coreRecord')}</h3>
      <JsonView value={q.data} />
    </section>
  )
}

/** Hubs d'une agence qui ont un hub dans le cœur : ce sont eux que la plateforme agrée. */
function AgencyHubs({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.relayHubs')
  const m = useTranslations('admin.relayHubs')
  const locale = useLocale()
  const tenant = (r: Row) => ctx.tenant
  const hub = (r: Row) => String(r.coreHubId)
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${ctx.base}/hubs`))}
      clientFilter={(r) => !!r.coreHubId}
      actions={decisions(t, tenant, hub)}
      rowKey={(r) => String(r.id)}
      emptyTitle={m('emptyTitle')}
      emptyText={m('emptyText')}
      drawerWidth="max-w-2xl"
      caseTitle={(r) => r.name ?? m('detail')}
      card={(r) => ({
        title: r.name ?? r.code ?? '—',
        subtitle: [r.code, r.addrCity].filter(Boolean).join(' · '),
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: m('occupancy'), value: `${formatNumber(r.currentOccupancy ?? 0, locale)} / ${formatNumber(r.capacityUnits ?? 0, locale)}` },
          { label: m('coreHub'), value: <Id value={r.coreHubId} /> },
          { label: m('created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      caseBody={(r) => <CoreHubInfo tenant={ctx.tenant} hub={String(r.coreHubId)} />}
    />
  )
}

/** Un hub du cœur qui n'appartient à aucune agence (point relais d'un opérateur) : on le désigne par son identifiant. */
function ById() {
  const t = useTranslations('admin.relayHubs')
  const m = useTranslations('admin.relayHubs.byId')
  const base = decisions(t, (r) => r.tenantId, (r) => r.hubId)
  const fields = [
    { name: 'tenantId', label: m('tenantId'), kind: 'uuid' as const, required: true, picker: { kind: 'tenant' as const } },
    { name: 'hubId', label: m('hubId'), kind: 'uuid' as const, required: true, picker: { kind: 'geoHub' as const, fills: { tenantId: 'tenantId' } } },
  ]
  const actions: IdAction[] = base.map((a) => ({
    id: a.id,
    title: a.title ?? a.label,
    text: a.text ?? '',
    confirmLabel: a.confirmLabel,
    tone: a.tone,
    reason: a.reason,
    success: a.success ?? '',
    fields: [...fields, ...(a.fields ?? []).map((f) => ({ name: f.name, label: f.label, kind: 'number' as const, required: f.required }))],
    run: (v, reason) => a.run(v, reason, v),
  }))
  return <IdActions actions={actions} columns={3} />
}

function Pois() {
  const t = useTranslations('admin.relayHubs.poi')
  const actions: IdAction[] = [
    {
      id: 'poi-verify', title: t('title'), text: t('text'), confirmLabel: t('confirm'), success: t('done'),
      fields: [
        { name: 'tenantId', label: t('tenantId'), kind: 'uuid', required: true, picker: { kind: 'tenant' } },
        { name: 'poiId', label: t('poiId'), kind: 'uuid', required: true, picker: { kind: 'poi', fills: { tenantId: 'tenantId' } } },
      ],
      run: (v) => post(`/api/v1/geo/tenants/${v.tenantId}/pois/${v.poiId}/verify`),
    },
  ]
  return <IdActions actions={actions} />
}

export default function RelayHubs() {
  const t = useTranslations('admin.relayHubs')
  const [tab, setTab] = useState('agency')
  return (
    <div className="space-y-6">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'agency', label: t('tabs.agency') }, { id: 'byId', label: t('tabs.byId') }, { id: 'poi', label: t('tabs.poi') }]} />
      {tab === 'agency' && <AgencyScope>{(ctx) => <AgencyHubs ctx={ctx} />}</AgencyScope>}
      {tab === 'byId' && <ById />}
      {tab === 'poi' && <Pois />}
    </div>
  )
}
