'use client'

import { useLocale, useTranslations } from 'next-intl'
import { get, patch, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef, FilterDef } from '../cases/types'
import { useStatusOptions } from '../ResourceList'
import { Id } from '../ui/Misc'
import type { AgencyCtx } from './AgencyScope'
import { act, is, type Row } from './shared'

const STATUSES = ['AVAILABLE', 'ASSIGNED', 'IN_MAINTENANCE']

/** Flotte locale de l'agence : affecter, mettre en maintenance, retirer. */
export default function Fleet({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.fleet')
  const locale = useLocale()
  const { where, base, agency } = ctx
  const options = useStatusOptions(STATUSES)
  const filters: FilterDef[] = [{ key: 'status', label: t('status'), type: 'select', options }]
  const actions: ActionDef<Row>[] = [
    act(t, 'assign', (r, _x, v) => patch(`${where}/vehicles/${r.id}/assign`, { delivererId: v.delivererId }), {
      show: (r) => is(r, 'AVAILABLE'),
      fields: [{ name: 'delivererId', label: t('delivererId'), type: 'uuid', required: true, picker: { kind: 'deliverer', scopeValue: String(agency.id) } }],
    }),
    act(t, 'unassign', (r) => patch(`${where}/vehicles/${r.id}/unassign`), { show: (r) => is(r, 'ASSIGNED') }),
    act(t, 'maintenance', (r) => patch(`${where}/vehicles/${r.id}/maintenance`), { show: (r) => !is(r, 'IN_MAINTENANCE') }),
    act(t, 'returnFromMaintenance', (r) => patch(`${where}/vehicles/${r.id}/maintenance/return`), { show: (r) => is(r, 'IN_MAINTENANCE') }),
    act(t, 'retire', (r) => patch(`${where}/vehicles/${r.id}/retire`), { tone: 'danger' }),
  ]
  return (
    <CaseBoard<Row>
      filters={filters}
      fetchRows={async () => unwrapList<Row>(await get(`${base}/vehicles`))}
      clientFilter={(r, f) => !f.status || String(r.status).toUpperCase() === f.status}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.licensePlate ?? t('detail')}
      card={(r) => ({
        title: r.licensePlate ?? '—',
        subtitle: [r.brand, r.model, r.year || undefined].filter(Boolean).join(' '),
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('type'), value: r.vehicleType ?? '—' },
          { label: t('deliverer'), value: r.assignedDelivererId ? <Id value={r.assignedDelivererId} /> : t('unassigned') },
          { label: t('source'), value: r.source ?? '—' },
        ],
      })}
      summary={(r) => [
        { label: t('assignedAt'), value: r.assignedAt ? formatDateTime(r.assignedAt, locale) : '—' },
        { label: t('maintenanceSince'), value: r.maintenanceStartedAt ? formatDateTime(r.maintenanceStartedAt, locale) : '—' },
        { label: t('fleetman'), value: r.fleetmanVehicleId ?? '—' },
        { label: t('coreVehicle'), value: r.coreVehicleId ? <Id value={r.coreVehicleId} /> : '—' },
      ]}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'vehicle', find: async (id) => unwrap<Row>(await get(`${where}/vehicles/${id}`)) }}
    />
  )
}
