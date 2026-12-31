'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { ApiError, get, post, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import UserName from '../chat/UserName'
import ResourceList from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { DescriptionList, Notice, PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'

type Row = Record<string, any>

const STEPS = ['PICKUP', 'DELIVERY', 'RELAY_DEPOSIT', 'RELAY_EXIT', 'RELAY_RETRIEVAL'] as const
const OUTCOMES = ['OK', 'WRONG_CODE', 'BLOCKED'] as const
const PAGE = 25

/** Codes qui ont échoué trop souvent : l'administrateur voit le nombre d'échecs, jamais un code, et peut débloquer l'étape. */
function Alerts() {
  const t = useTranslations('admin.handoverSupervision')
  const locale = useLocale()
  const step = (s: unknown) => (STEPS.includes(s as (typeof STEPS)[number]) ? t(`steps.${s}`) : String(s ?? '—'))

  const actions: ActionDef<Row>[] = [
    {
      id: 'unblock',
      label: t('actions.unblock'),
      title: t('actions.unblockTitle'),
      text: t('actions.unblockText'),
      confirmLabel: t('actions.unblockConfirm'),
      success: t('actions.unblockDone'),
      reason: 'required',
      run: async (r, reason) => {
        try {
          return await post(`/api/v1/admin/handover-alerts/${r.deliveryId}/${r.step}/unblock`, { reason })
        } catch (e) {
          if (e instanceof ApiError && e.status === 404) throw new Error(t('actions.notFound'))
          throw e
        }
      },
    },
  ]

  return (
    <ResourceList<Row>
      pageSize={PAGE}
      fetchRows={async (_f, page, size) => {
        const rows = unwrapList<Row>(await get('/api/v1/admin/handover-alerts', { limit: 200 }))
        return rows.slice(page * size, (page + 1) * size)
      }}
      rowKey={(r, i) => `${r.deliveryId}-${r.step}-${i}`}
      detailTitle={() => t('alerts.detail')}
      empty={<p className="px-6 py-12 text-center text-[13.5px] text-adm-mute">{t('alerts.empty')}</p>}
      actions={actions}
      detail={(r) => (
        <div className="space-y-5">
          <Notice tone="info" title={t('neverCodeTitle')}>{t('neverCode')}</Notice>
          <DescriptionList
            items={[
              { label: t('cols.step'), value: step(r.step) },
              { label: t('cols.delivery'), value: <Id value={r.deliveryId} full className="break-all" /> },
              { label: t('cols.failures'), value: <span className="tnum">{r.failures}</span> },
              { label: t('cols.cumulative'), value: <span className="tnum">{r.cumulative}</span> },
              { label: t('cols.blockedUntil'), value: r.blockedUntil ? formatDateTime(r.blockedUntil, locale) : t('notBlocked') },
              { label: t('cols.lastFailure'), value: formatDateTime(r.lastFailureAt, locale) },
              { label: t('cols.alertedAt'), value: formatDateTime(r.alertedAt, locale) },
            ]}
          />
        </div>
      )}
      columns={[
        { key: 'alertedAt', header: t('cols.alertedAt'), cell: (r) => <span className="whitespace-nowrap text-adm-mute">{formatDateTime(r.alertedAt, locale)}</span> },
        { key: 'step', header: t('cols.step'), cell: (r) => <Tag tone="warn">{step(r.step)}</Tag> },
        { key: 'delivery', header: t('cols.delivery'), hideBelow: 'md', cell: (r) => <Id value={r.deliveryId} /> },
        { key: 'cumulative', header: t('cols.cumulative'), align: 'right', cell: (r) => <span className="tnum">{r.cumulative}</span> },
        { key: 'blocked', header: t('cols.blockedUntil'), hideBelow: 'lg', cell: (r) => (r.blockedUntil ? <span className="text-adm-mute">{formatDateTime(r.blockedUntil, locale)}</span> : '—') },
      ]}
    />
  )
}

/** Une ligne par vérification d'un code, jamais le code lui-même. */
function Journal() {
  const t = useTranslations('admin.handoverSupervision')
  const locale = useLocale()
  const filters: FilterDef[] = [
    { key: 'deliveryId', label: t('cols.delivery'), type: 'uuid' },
    { key: 'step', label: t('cols.step'), type: 'select', options: [{ value: '', label: t('filters.all') }, ...STEPS.map((s) => ({ value: s, label: t(`steps.${s}`) }))] },
    { key: 'outcome', label: t('cols.outcome'), type: 'select', options: [{ value: '', label: t('filters.all') }, ...OUTCOMES.map((o) => ({ value: o, label: t(`outcomes.${o}`) }))] },
    { key: 'actorUserId', label: t('cols.person'), type: 'uuid' },
    { key: 'from', label: t('filters.from'), type: 'date' },
    { key: 'to', label: t('filters.to'), type: 'date' },
  ]
  const tone = (o: string) => (o === 'OK' ? 'ok' : o === 'BLOCKED' ? 'bad' : 'warn')
  return (
    <ResourceList<Row>
      pageSize={PAGE}
      filters={filters}
      fetchRows={async (f, page, size) =>
        unwrapList<Row>(await get('/api/v1/admin/handover-alerts/journal', { ...f, limit: size, offset: page * size }))
      }
      rowKey={(r, i) => String(r.id ?? i)}
      detailTitle={() => t('journal.detail')}
      empty={<p className="px-6 py-12 text-center text-[13.5px] text-adm-mute">{t('journal.empty')}</p>}
      detail={(r) => (
        <DescriptionList
          items={[
            { label: t('cols.when'), value: formatDateTime(r.occurredAt, locale) },
            { label: t('cols.step'), value: t(`steps.${r.step}`) },
            { label: t('cols.outcome'), value: t(`outcomes.${r.outcome}`) },
            { label: t('cols.delivery'), value: <Id value={r.deliveryId} full className="break-all" /> },
            { label: t('cols.person'), value: r.actorUserId ? <UserName id={r.actorUserId} /> : '—' },
          ]}
        />
      )}
      columns={[
        { key: 'when', header: t('cols.when'), cell: (r) => <span className="whitespace-nowrap text-adm-mute">{formatDateTime(r.occurredAt, locale)}</span> },
        { key: 'step', header: t('cols.step'), cell: (r) => (STEPS.includes(r.step) ? t(`steps.${r.step}`) : String(r.step ?? '—')) },
        { key: 'outcome', header: t('cols.outcome'), cell: (r) => <Tag tone={tone(r.outcome)}>{OUTCOMES.includes(r.outcome) ? t(`outcomes.${r.outcome}`) : String(r.outcome ?? '—')}</Tag> },
        { key: 'delivery', header: t('cols.delivery'), hideBelow: 'md', cell: (r) => <Id value={r.deliveryId} /> },
        { key: 'person', header: t('cols.person'), hideBelow: 'lg', cell: (r) => (r.actorUserId ? <UserName id={r.actorUserId} /> : '—') },
      ]}
    />
  )
}

/** Supervision des remises : alertes de codes faux répétés, déblocage motivé, et journal de chaque tentative. */
export default function HandoverSupervision() {
  const t = useTranslations('admin.handoverSupervision')
  const [tab, setTab] = useState('alerts')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'alerts', label: t('tabs.alerts') }, { id: 'journal', label: t('tabs.journal') }]} />
        {tab === 'alerts' ? <Alerts /> : <Journal />}
      </div>
    </>
  )
}
