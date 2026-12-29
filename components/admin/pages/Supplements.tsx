'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { ApiError, get, post, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney } from '@/lib/admin/client/format'
import UserName from '../chat/UserName'
import { FieldValue } from '../EntityDetails'
import RulesJournal from '../rules/RulesJournal'
import ResourceList from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { DescriptionList, Notice, PageHeader } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'

type Row = Record<string, any>

/** Un changement de lieu (adresse ou relais) ou de destinataire (contacts, compte, mode). */
const isPlace = (r: Row) => r.kind === 'ADDRESS' || r.kind === 'RELAY_TARGET'
const PAGE = 25

function Due() {
  const t = useTranslations('admin.supplements')
  const locale = useLocale()
  const filters: FilterDef[] = [
    { key: 'kind', label: t('filters.kind'), type: 'select', options: [{ value: '', label: t('filters.all') }, { value: 'CONTACT', label: t('kind.CONTACT') }, { value: 'PLACE', label: t('kind.PLACE') }] },
  ]
  const kindLabel = (r: Row) => (isPlace(r) ? t(`kind.${r.kind}`) : t.has(`kind.${r.kind}`) ? t(`kind.${r.kind}`) : String(r.kind ?? '—'))

  // 409 : quelqu'un a déjà tranché. Le message le dit ; la liste se relit avec « Actualiser ».
  const settle = (outcome: 'PAID' | 'WAIVED') => async (r: Row, reason: string) => {
    try {
      return await post(`/api/v1/admin/recipient-change-supplements/${r.id}/settle`, { outcome, reason })
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) throw new Error(t('alreadySettled'))
      if (e instanceof ApiError && e.status === 404) throw new Error(t('notFound'))
      throw e
    }
  }
  const actions: ActionDef<Row>[] = [
    { id: 'paid', label: t('actions.paid'), title: t('actions.paidTitle'), text: t('actions.paidText'), confirmLabel: t('actions.paidConfirm'), success: t('actions.paidDone'), reason: 'required', run: settle('PAID') },
    { id: 'waived', label: t('actions.waived'), tone: 'danger', title: t('actions.waivedTitle'), text: t('actions.waivedText'), confirmLabel: t('actions.waivedConfirm'), success: t('actions.waivedDone'), reason: 'required', run: settle('WAIVED') },
  ]

  return (
    <ResourceList<Row>
      pageSize={PAGE}
      filters={filters}
      clientFilter={(r, f) => !f.kind || (f.kind === 'PLACE' ? isPlace(r) : r.kind === f.kind)}
      fetchRows={async (_f, page, size) => unwrapList<Row>(await get('/api/v1/admin/recipient-change-supplements', { limit: size, offset: page * size }))}
      rowKey={(r, i) => String(r.id ?? i)}
      detailTitle={() => t('detail')}
      empty={<p className="px-6 py-12 text-center text-[13.5px] text-adm-mute">{t('empty')}</p>}
      detail={(r) => (
        <div className="space-y-5">
          <Notice tone="warn" title={t('moneyTitle')}>{t('moneyText')}</Notice>
          <DescriptionList
            items={[
              { label: t('cols.kind'), value: kindLabel(r) },
              { label: t('cols.amount'), value: <span className="tnum font-medium">{formatMoney(r.feeAmount, r.feeCurrency, locale)}</span> },
              { label: t('cols.by'), value: <UserName id={r.changedBy} /> },
              { label: t('cols.when'), value: formatDateTime(r.changedAt, locale) },
              { label: t('cols.need'), value: <Id value={r.deliveryNeedId} full className="break-all" /> },
              { label: t('cols.delivery'), value: <Id value={r.deliveryId} full className="break-all" /> },
              { label: t('cols.before'), value: <FieldValue name="beforeSnapshot" value={r.beforeSnapshot} /> },
              { label: t('cols.after'), value: <FieldValue name="afterSnapshot" value={r.afterSnapshot} /> },
              { label: t('cols.note'), value: r.note },
            ]}
          />
        </div>
      )}
      actions={actions}
      columns={[
        { key: 'when', header: t('cols.when'), cell: (r) => <span className="whitespace-nowrap text-adm-mute">{formatDateTime(r.changedAt, locale)}</span> },
        { key: 'kind', header: t('cols.kind'), cell: (r) => <Tag tone={isPlace(r) ? 'info' : 'neutral'}>{kindLabel(r)}</Tag> },
        { key: 'need', header: t('cols.need'), hideBelow: 'md', cell: (r) => <Id value={r.deliveryNeedId} /> },
        { key: 'by', header: t('cols.by'), hideBelow: 'lg', cell: (r) => <UserName id={r.changedBy} /> },
        { key: 'amount', header: t('cols.amount'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(r.feeAmount, r.feeCurrency, locale)}</span> },
      ]}
    />
  )
}

function Settled() {
  const t = useTranslations('admin.supplements')
  const locale = useLocale()
  return (
    <RulesJournal
      action="RECIPIENT_SUPPLEMENT_SETTLED"
      namespace="admin.supplements"
      title={t('settled.title')}
      text={t('settled.text')}
      summarize={(d) => (
        <span className="flex flex-wrap items-center gap-x-2">
          <Tag tone={d?.outcome === 'PAID' ? 'ok' : 'warn'}>{d?.outcome === 'PAID' ? t('outcome.PAID') : d?.outcome === 'WAIVED' ? t('outcome.WAIVED') : String(d?.outcome ?? '—')}</Tag>
          <span className="tnum">{formatMoney(d?.amount, d?.currency, locale)}</span>
          {!!d?.deliveryNeedId && <Id value={d.deliveryNeedId} />}
        </span>
      )}
    />
  )
}

/** Suppléments à régler : changements de destinataire et de lieu faits après la collecte, dont le frais attend une décision. */
export default function Supplements() {
  const t = useTranslations('admin.supplements')
  const [tab, setTab] = useState('due')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Notice tone="info">{t('outside')}</Notice>
        <Tabs value={tab} onChange={setTab} items={[{ id: 'due', label: t('tabs.due') }, { id: 'settled', label: t('tabs.settled') }]} />
        {tab === 'due' ? <Due /> : <Settled />}
      </div>
    </>
  )
}
