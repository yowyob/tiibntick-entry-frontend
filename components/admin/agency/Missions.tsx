'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, patch, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney, localToIso } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef, FilterDef } from '../cases/types'
import { Id } from '../ui/Misc'
import Tabs from '../ui/Tabs'
import { useStatusOptions } from '../ResourceList'
import type { AgencyCtx } from './AgencyScope'
import { act, byAge, is, type Row } from './shared'

const MISSION_STATUS = ['DRAFT', 'PENDING', 'ASSIGNED', 'IN_TRANSIT', 'AT_HUB', 'DELIVERED', 'FAILED']

/** Demandes déposées par les clients auprès de l'agence : approuver crée la mission, rejeter exige un motif. */
export function IntakeBoard({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.intake')
  const { where, base, agency } = ctx
  const pending = (r: Row) => is(r, 'PENDING')
  const actions: ActionDef<Row>[] = [
    act(t, 'approve', (r, _x, v) => post(`${where}/intake-requests/${r.id}/approve`, { delivererId: v.delivererId || undefined, vehicleId: v.vehicleId || undefined, targetHubId: v.targetHubId || undefined }), {
      show: pending,
      fields: [
        { name: 'delivererId', label: t('delivererId'), type: 'uuid', picker: { kind: 'deliverer', scopeValue: String(agency.id) } },
        { name: 'vehicleId', label: t('vehicleId'), type: 'uuid', picker: { kind: 'vehicle', scopeValue: String(agency.id) } },
        { name: 'targetHubId', label: t('targetHubId'), type: 'uuid', picker: { kind: 'hub', scopeValue: String(agency.id) } },
      ],
    }),
    act(t, 'reject', (r, reason) => post(`${where}/intake-requests/${r.id}/reject`, { reason }), { show: pending, tone: 'danger', reason: 'required' }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/intake-requests`))}
      sort={byAge('createdAt')}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      drawerWidth="max-w-xl"
      caseTitle={(r) => r.referenceCode ?? t('detail')}
      card={(r) => ({
        title: `${r.senderName ?? '—'} → ${r.recipientName ?? '—'}`,
        subtitle: r.deliveryAddress,
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('mode'), value: r.deliveryMode ?? '—' },
          { label: t('branch'), value: r.branchName ?? '—' },
          { label: t('reference'), value: r.referenceCode ?? '—' },
        ],
      })}
    />
  )
}

function MissionBoard({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.missions')
  const locale = useLocale()
  const { where, base, agency } = ctx
  const options = useStatusOptions(MISSION_STATUS)
  const filters: FilterDef[] = [{ key: 'status', label: t('status'), type: 'select', options }]
  const scope = { kind: 'deliverer' as const, scopeValue: String(agency.id) }
  const assignFields = [
    { name: 'delivererId', label: t('delivererId'), type: 'uuid' as const, required: true, picker: scope },
    { name: 'vehicleId', label: t('vehicleId'), type: 'uuid' as const, picker: { kind: 'vehicle' as const, scopeValue: String(agency.id) } },
  ]
  const assignBody = (v: Record<string, string>) => ({ delivererId: v.delivererId, vehicleId: v.vehicleId || undefined })
  const actions: ActionDef<Row>[] = [
    act(t, 'assign', (r, _x, v) => patch(`${where}/missions/${r.id}/assign`, assignBody(v)), { show: (r) => is(r, 'DRAFT', 'PENDING'), fields: assignFields }),
    act(t, 'reassign', (r, _x, v) => patch(`${where}/missions/${r.id}/reassign`, assignBody(v)), { show: (r) => is(r, 'ASSIGNED'), fields: assignFields }),
    act(t, 'reschedule', (r, _x, v) => patch(`${where}/missions/${r.id}/reschedule`, { newScheduledAt: localToIso(v.newScheduledAt) }), {
      show: (r) => is(r, 'DRAFT', 'PENDING', 'ASSIGNED'),
      fields: [{ name: 'newScheduledAt', label: t('newScheduledAt'), type: 'datetime-local', required: true }],
    }),
    act(t, 'cancel', (r, reason) => patch(`${where}/missions/${r.id}/cancel`, { reason }), { show: (r) => !is(r, 'DELIVERED', 'FAILED'), tone: 'danger', reason: 'required' }),
  ]
  return (
    <CaseBoard<Row>
      filters={filters}
      fetchRows={async (f) => unwrapList<Row>(await get(`${base}/missions`, f.status ? { status: f.status } : undefined))}
      sort={byAge('createdAt')}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      drawerWidth="max-w-2xl"
      caseTitle={(r) => `${r.pickupAddress ?? '—'} → ${r.deliveryAddress ?? '—'}`}
      card={(r) => ({
        title: `${r.pickupAddress ?? '—'} → ${r.deliveryAddress ?? '—'}`,
        subtitle: [r.senderName, r.recipientName].filter(Boolean).join(' → '),
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('scheduled'), value: r.scheduledAt ? formatDateTime(r.scheduledAt, locale) : '—' },
          { label: t('quoted'), value: r.quotedAmount != null ? formatMoney(r.quotedAmount, r.quotedCurrency ?? 'XAF', locale) : '—' },
          { label: t('deliverer'), value: r.assignedDelivererId ? <Id value={r.assignedDelivererId} /> : t('unassigned') },
          { label: t('distance'), value: r.distanceKm != null ? `${r.distanceKm} km` : '—' },
        ],
      })}
      summary={(r) => [
        { label: t('recipient'), value: [r.recipientName, r.recipientPhone].filter(Boolean).join(' · ') || '—' },
        { label: t('weight'), value: r.weightKg != null ? `${r.weightKg} kg` : '—' },
        { label: t('vehicle'), value: r.assignedVehicleId ? <Id value={r.assignedVehicleId} /> : '—' },
        { label: t('hub'), value: r.targetHubId ? <Id value={r.targetHubId} /> : '—' },
        { label: t('created'), value: formatDateTime(r.createdAt, locale) },
      ]}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'noList', find: async (id) => unwrap<Row>(await get(`${where}/missions/${id}`)) }}
    />
  )
}

export default function Missions({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.missions')
  const [tab, setTab] = useState('missions')
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[{ id: 'missions', label: t('tabs.missions') }, { id: 'intake', label: t('tabs.intake') }]} />
      {tab === 'missions' ? <MissionBoard ctx={ctx} /> : <IntakeBoard ctx={ctx} />}
    </div>
  )
}
