'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, get, patch, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDate, formatDateTime, formatNumber } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef } from '../cases/types'
import { Id } from '../ui/Misc'
import Tabs from '../ui/Tabs'
import type { AgencyCtx } from './AgencyScope'
import { act, is, num, type Row } from './shared'

export function Deliverers({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.deliverers')
  const locale = useLocale()
  const { where, base, agency } = ctx
  const actions: ActionDef<Row>[] = [
    act(t, 'suspend', (r) => patch(`${where}/deliverers/${r.id}/suspend`), { show: (r) => !is(r, 'SUSPENDED'), tone: 'danger' }),
    act(t, 'reactivate', (r) => patch(`${where}/deliverers/${r.id}/reactivate`), { show: (r) => is(r, 'SUSPENDED') }),
    act(t, 'changeBranch', (r, _x, v) => patch(`${where}/deliverers/${r.id}/branch`, { branchId: v.branchId }), {
      fields: [{ name: 'branchId', label: t('branchId'), type: 'uuid', required: true, picker: { kind: 'branch', scopeValue: String(agency.id) } }],
    }),
    act(t, 'endContract', (r) => del(`${where}/deliverers/${r.id}/contracts/active`), { tone: 'danger' }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/deliverers`))}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.phone ?? r.fullName ?? t('detail')}
      card={(r) => ({
        title: r.fullName ?? r.phone ?? '—',
        subtitle: r.phone,
        status: r.status,
        since: r.joinedAt,
        tone: is(r, 'SUSPENDED') ? 'bad' : 'neutral',
        meta: [
          { label: t('branch'), value: r.branchId ? <Id value={r.branchId} /> : '—' },
          { label: t('joined'), value: formatDateTime(r.joinedAt, locale) },
        ],
      })}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'deliverer', find: async (id) => unwrap<Row>(await get(`${where}/deliverers/${id}`)) }}
    />
  )
}

export function Staff({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.staff')
  const { where, base } = ctx
  const actions: ActionDef<Row>[] = [
    act(t, 'suspend', (r) => patch(`${where}/staff/${r.id}/suspend`), { show: (r) => !is(r, 'SUSPENDED'), tone: 'danger' }),
    act(t, 'reactivate', (r) => patch(`${where}/staff/${r.id}/reactivate`), { show: (r) => is(r, 'SUSPENDED') }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/staff`))}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.fullName ?? t('detail')}
      card={(r) => ({
        title: r.fullName ?? '—',
        subtitle: r.email ?? r.phone,
        status: r.status,
        tone: is(r, 'SUSPENDED') ? 'bad' : 'neutral',
        meta: [{ label: t('role'), value: r.role ?? '—' }],
      })}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'staff', find: async (id) => unwrapList<Row>(await get(`${base}/staff`)).find((r) => String(r.id) === id) ?? Promise.reject(new Error(t('notFound'))) }}
    />
  )
}

function Contracts({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.contracts')
  const locale = useLocale()
  const { where, base } = ctx
  const actions: ActionDef<Row>[] = [
    act(t, 'renew', (r, _x, v) => post(`${where}/contracts/${r.id}/renew`, { endDate: v.endDate }), {
      fields: [{ name: 'endDate', label: t('endDate'), type: 'date', required: true }],
    }),
    act(t, 'remuneration', (r, _x, v) => patch(`${where}/contracts/${r.id}/remuneration`, { baseSalary: num(v.baseSalary), commissionRate: num(v.commissionRate) }), {
      fields: [
        { name: 'baseSalary', label: t('baseSalary'), type: 'number', initial: (r) => String(r.baseSalary ?? '') },
        { name: 'commissionRate', label: t('commissionRate'), type: 'number', initial: (r) => String(r.commissionRate ?? ''), hint: t('commissionHint') },
      ],
    }),
    act(t, 'end', (r) => del(`${where}/deliverers/${r.delivererId}/contracts/active`), { show: (r) => is(r, 'ACTIVE'), tone: 'danger' }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/contracts`))}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.contractType ?? t('detail')}
      card={(r) => ({
        title: `${r.contractType ?? t('detail')} · ${r.remunerationModel ?? '—'}`,
        subtitle: `${formatDate(r.startDate, locale)} → ${r.endDate ? formatDate(r.endDate, locale) : t('openEnded')}`,
        status: r.status,
        since: r.signedAt,
        meta: [
          { label: t('baseSalary'), value: r.baseSalary != null ? formatNumber(r.baseSalary, locale) : '—' },
          { label: t('commissionRate'), value: r.commissionRate != null ? `${r.commissionRate}` : '—' },
          { label: t('deliverer'), value: <Id value={r.delivererId} /> },
        ],
      })}
    />
  )
}

function Freelancers({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.freelancers')
  const locale = useLocale()
  const { where, base } = ctx
  const live = (r: Row) => is(r, 'ACTIVE', 'PAUSED')
  const actions: ActionDef<Row>[] = [
    act(t, 'pause', (r) => patch(`${where}/freelancers/associations/${r.id}/pause`), { show: (r) => is(r, 'ACTIVE') }),
    act(t, 'end', (r, _x, v) => patch(`${where}/freelancers/associations/${r.id}/end`, { endDate: v.endDate || undefined }), { show: live, tone: 'danger', fields: [{ name: 'endDate', label: t('endDate'), type: 'date', hint: t('endDateHint') }] }),
    act(t, 'cancel', (r) => patch(`${where}/freelancers/associations/${r.id}/cancel`), { show: live, tone: 'danger' }),
  ]
  return (
    <CaseBoard<Row>
      fetchRows={async () => unwrapList<Row>(await get(`${base}/freelancers`))}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={() => t('detail')}
      card={(r) => ({
        title: t('association'),
        subtitle: <Id value={r.freelancerActorId} />,
        status: r.status,
        since: r.associatedAt,
        meta: [
          { label: t('commissionRate'), value: r.commissionRate != null ? `${r.commissionRate}` : '—' },
          { label: t('start'), value: formatDate(r.startDate, locale) },
          { label: t('end'), value: r.endDate ? formatDate(r.endDate, locale) : '—' },
        ],
      })}
    />
  )
}

export default function Workforce({ ctx }: { ctx: AgencyCtx }) {
  const t = useTranslations('admin.agencyOps.workforce')
  const [tab, setTab] = useState('deliverers')
  return (
    <div className="space-y-5">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'deliverers', label: t('tabs.deliverers') },
          { id: 'contracts', label: t('tabs.contracts') },
          { id: 'freelancers', label: t('tabs.freelancers') },
          { id: 'staff', label: t('tabs.staff') },
        ]}
      />
      {tab === 'deliverers' && <Deliverers ctx={ctx} />}
      {tab === 'contracts' && <Contracts ctx={ctx} />}
      {tab === 'freelancers' && <Freelancers ctx={ctx} />}
      {tab === 'staff' && <Staff ctx={ctx} />}
    </div>
  )
}
