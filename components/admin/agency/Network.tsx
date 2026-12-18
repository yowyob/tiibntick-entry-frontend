'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, get, patch, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef } from '../cases/types'
import IdActions from '../IdActions'
import { Id } from '../ui/Misc'
import { Status } from '../ui/Status'
import Tabs from '../ui/Tabs'
import type { AgencyCtx } from './AgencyScope'
import { act, byAge, is, num, type Row } from './shared'

const OPEN_CLOSED = ['OPEN', 'CLOSED']

function Branches({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.branches')
  const locale = useLocale()
  const { where, base } = ctx
  const actions: ActionDef<Row>[] = [
    act(t, 'assignManager', (r, _x, v) => patch(`${where}/branches/${r.id}/manager`, undefined, { managerId: v.managerId }), {
      fields: [{ name: 'managerId', label: t('managerId'), type: 'uuid', required: true, picker: { kind: 'user' } }],
    }),
    act(t, 'clearManager', (r) => del(`${where}/branches/${r.id}/manager`), { show: (r) => !!r.managerId }),
    act(t, 'reopen', (r) => patch(`${where}/branches/${r.id}/status`, undefined, { status: 'OPEN' }), { show: (r) => is(r, 'CLOSED') }),
    act(t, 'close', (r) => del(`${where}/branches/${r.id}`), { show: (r) => !is(r, 'CLOSED'), tone: 'danger' }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/branches`))}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.name ?? t('detail')}
      card={(r) => ({
        title: r.name ?? r.code ?? '—',
        subtitle: [r.code, r.address?.city].filter(Boolean).join(' · '),
        status: r.status,
        since: r.createdAt,
        tone: is(r, 'CLOSED') ? 'warn' : 'neutral',
        meta: [
          { label: t('manager'), value: r.managerId ? <Id value={r.managerId} /> : t('noManager') },
          { label: t('city'), value: [r.address?.quarter, r.address?.city, r.address?.country].filter(Boolean).join(', ') || '—' },
          { label: t('created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'branch', find: async (id) => unwrap<Row>(await get(`${where}/branches/${id}`)) }}
    />
  )
}

/** Les transferts de colis qu'un gérant de hub doit valider ; l'administrateur peut trancher à sa place. */
function HubHandoffs({ ctx, hubId }: { ctx: AgencyCtx; hubId: string }) {
  const t = useTranslations('admin.agencyOps.handoffs')
  const locale = useLocale()
  const sign = { validatorActorId: ctx.user.id, validatorLabel: 'TiiBnTick administration' }
  const pending = (r: Row) => is(r, 'PENDING', 'REQUESTED', 'AWAITING_VALIDATION')
  const actions: ActionDef<Row>[] = [
    act(t, 'approve', (r) => post(`${ctx.where}/hub-handoffs/${r.id}/approve`, sign), { show: pending }),
    act(t, 'reject', (r, reason) => post(`${ctx.where}/hub-handoffs/${r.id}/reject`, { ...sign, notes: reason }), { show: pending, tone: 'danger', reason: 'required' }),
  ]
  return (
    <section className="space-y-3">
      <h3 className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('title')}</h3>
      <CaseBoard<Row>
        fetchRows={async () => unwrapList<Row>(await get(`${ctx.where}/hubs/${hubId}/handoffs/pending`))}
        sort={byAge('createdAt')}
        actions={actions}
        rowKey={(r) => String(r.id)}
        emptyTitle={t('emptyTitle')}
        emptyText={t('emptyText')}
        drawerWidth="max-w-lg"
        caseTitle={(r) => r.trackingCode ?? t('detail')}
        card={(r) => ({
          title: r.trackingCode ?? t('detail'),
          subtitle: r.requesterLabel,
          status: r.status,
          since: r.createdAt,
          meta: [
            { label: t('type'), value: r.handoffType ?? '—' },
            { label: t('requester'), value: r.requesterRole ?? '—' },
            { label: t('created'), value: formatDateTime(r.createdAt, locale) },
          ],
        })}
      />
    </section>
  )
}

function Hubs({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.hubs')
  const locale = useLocale()
  const { where, base, agency } = ctx
  const status = (id: 'open' | 'close'): ActionDef<Row> =>
    act(t, id, (r) => patch(`${where}/hubs/${r.id}/status`, { status: id === 'open' ? 'OPEN' : 'CLOSED' }), { show: (r) => (id === 'open' ? is(r, 'CLOSED') : !is(r, 'CLOSED')), tone: id === 'close' ? 'danger' : undefined })
  const actions: ActionDef<Row>[] = [
    status('open'),
    status('close'),
    act(t, 'configure', (r, _x, v) => patch(`${where}/hubs/${r.id}`, { name: v.name || undefined, capacityUnits: num(v.capacityUnits), retentionDelayHours: num(v.retentionDelayHours), openingHours: v.openingHours || undefined }), {
      fields: [
        { name: 'name', label: t('name'), initial: (r) => String(r.name ?? '') },
        { name: 'capacityUnits', label: t('capacity'), type: 'number', initial: (r) => String(r.capacityUnits ?? '') },
        { name: 'retentionDelayHours', label: t('retention'), type: 'number', initial: (r) => String(r.retentionDelayHours ?? '') },
        { name: 'openingHours', label: t('openingHours'), initial: (r) => String(r.openingHours ?? '') },
      ],
    }),
    act(t, 'attachBranch', (r, _x, v) => patch(`${where}/hubs/${r.id}/branch`, { branchId: v.branchId }), {
      fields: [{ name: 'branchId', label: t('branchId'), type: 'uuid', required: true, picker: { kind: 'branch', scopeValue: String(agency.id) } }],
    }),
    act(t, 'assignOperator', (r, _x, v) => patch(`${where}/hubs/${r.id}/operator`, { operatorUserId: v.operatorUserId, operatorEmail: v.operatorEmail || undefined, operatorName: v.operatorName || undefined }), {
      fields: [
        { name: 'operatorUserId', label: t('operatorUserId'), type: 'uuid', required: true, picker: { kind: 'user' } },
        { name: 'operatorEmail', label: t('operatorEmail') },
        { name: 'operatorName', label: t('operatorName') },
      ],
    }),
  ]
  return (
    <div className="space-y-6">
      <CaseBoard<Row>
        fetchRows={async () => unwrapList<Row>(await get(`${base}/hubs`))}
        actions={actions}
        rowKey={(r) => String(r.id)}
        emptyTitle={t('emptyTitle')}
        emptyText={t('emptyText')}
        drawerWidth="max-w-3xl"
        caseTitle={(r) => r.name ?? t('detail')}
        card={(r) => ({
          title: r.name ?? r.code ?? '—',
          subtitle: [r.code, r.addrCity].filter(Boolean).join(' · '),
          status: r.status,
          since: r.createdAt,
          meta: [
            { label: t('occupancy'), value: `${formatNumber(r.currentOccupancy ?? 0, locale)} / ${formatNumber(r.capacityUnits ?? 0, locale)}` },
            { label: t('operator'), value: r.operatorName ?? r.operatorEmail ?? t('noOperator') },
            { label: t('created'), value: formatDateTime(r.createdAt, locale) },
          ],
        })}
        summary={(r) => [
          { label: t('status'), value: <Status value={r.status} /> },
          { label: t('free'), value: formatNumber(r.availableSpace ?? 0, locale) },
          { label: t('retention'), value: r.retentionDelayHours != null ? `${r.retentionDelayHours} h` : '—' },
          { label: t('openingHours'), value: r.openingHours ?? '—' },
          { label: t('address'), value: [r.addrStreet, r.addrQuarter, r.addrCity, r.addrCountry].filter(Boolean).join(', ') || '—' },
          { label: t('coreHub'), value: r.coreHubId ? <Id value={r.coreHubId} /> : t('noCoreHub') },
        ]}
        caseBody={(r) => <HubHandoffs ctx={ctx} hubId={String(r.id)} />}
        lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'hub', find: async (id) => unwrap<Row>(await get(`${where}/hubs/${id}`)) }}
      />
      <ExpiredParcels ctx={ctx} />
    </div>
  )
}

/** Rattrape les colis dont le délai de garde est dépassé, pour tout l'espace de l'agence. */
function ExpiredParcels({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.hubs.expired')
  return (
    <IdActions
      columns={1}
      actions={[{ id: 'expired', title: t('title'), text: t('text'), confirmLabel: t('confirm'), success: t('done'), fields: [], run: () => post(`${ctx.where}/hubs/expired/process`) }]}
    />
  )
}

export default function Network({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.network')
  const [tab, setTab] = useState('hubs')
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'hubs', label: t('tabs.hubs') }, { id: 'branches', label: t('tabs.branches') }]} />
      {tab === 'hubs' ? <Hubs ctx={ctx} /> : <Branches ctx={ctx} />}
    </div>
  )
}
