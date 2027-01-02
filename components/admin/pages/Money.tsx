'use client'

import { AsyncBlock, SkeletonStats } from '../ui/States'
import { Wallet } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, post, unwrap } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Notice, PageHeader, Panel } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status } from '../ui/Status'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'
import { CashClosures, Reconciliation, Statements, UnpaidSettlements } from './MoneyBoard'

type Row = Record<string, any>
const pick = (r: Row, ...keys: string[]) => keys.map((k) => r[k]).find((v) => v !== undefined && v !== null)

function Escrows() {
  const t = useTranslations('admin.money.escrows')
  const locale = useLocale()
  const options = useStatusOptions(['HELD', 'FROZEN', 'RELEASED', 'REFUNDED'])
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: 'HELD' }]
  const open = (r: Row) => ['HELD', 'FROZEN'].includes(String(pick(r, 'status')).toUpperCase())
  const id = (r: Row) => String(pick(r, 'delivery_id', 'deliveryId', 'id'))
  const actions: ActionDef<Row>[] = [
    { id: 'release', label: t('actions.release'), show: open, title: t('actions.releaseTitle'), text: t('actions.releaseText'), confirmLabel: t('actions.release'), success: t('actions.releaseDone'), reason: 'required', reasonMin: 10, run: (r, reason) => post(`/api/v1/admin/escrows/${id(r)}/release`, undefined, { reason }) },
    { id: 'refund', label: t('actions.refund'), tone: 'danger', show: open, title: t('actions.refundTitle'), text: t('actions.refundText'), confirmLabel: t('actions.refund'), success: t('actions.refundDone'), reason: 'required', reasonMin: 10, run: (r, reason) => post(`/api/v1/admin/escrows/${id(r)}/refund`, undefined, { reason }) },
  ]
  return (
    <ResourceList<Row>
      path="/api/v1/admin/escrows"
      filters={filters}
      actions={actions}
      rowKey={(r, i) => id(r) + i}
      detailTitle={() => t('detail')}
      columns={[
        { key: 'delivery', header: t('cols.delivery'), cell: (r) => <Id value={pick(r, 'delivery_id', 'deliveryId', 'id')} /> },
        { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
        { key: 'amount', header: t('cols.amount'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(pick(r, 'amount', 'total_amount', 'totalAmount'), pick(r, 'currency'), locale)}</span> },
        { key: 'payer', header: t('cols.payer'), hideBelow: 'md', cell: (r) => <Id value={pick(r, 'payer_id', 'payerId', 'payer')} /> },
        { key: 'courier', header: t('cols.courier'), hideBelow: 'lg', cell: (r) => <Id value={pick(r, 'courier_id', 'courierId', 'delivery_person_id', 'deliveryPersonId')} /> },
        { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(pick(r, 'created_at', 'createdAt'), locale)}</span> },
      ]}
    />
  )
}

export function PlatformWallet() {
  const t = useTranslations('admin.money.wallet')
  const locale = useLocale()
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  const q = useQuery(async () => unwrap<Row>(await get('/api/v1/admin/payments/platform-wallet')), [])
  const w = q.data
  // Un identifiant réglé dans l'environnement du serveur l'emporte toujours : le Core refuse alors tout choix (409).
  const fixedByServer = w?.source === 'CONFIGURED'
  return (
    <Panel title={t('title')} description={t('description')} actions={<Button size="sm" variant="ghost" onClick={q.reload}>{t('refresh')}</Button>}>
      {!w ? (
        <AsyncBlock query={q} skeleton={<SkeletonStats />}>{() => null}</AsyncBlock>
      ) : w.configured ? (
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('balance')}</p>
            <p className="tnum mt-2 font-adm-serif text-[44px] leading-none text-adm-ink">{formatMoney(w.balance, w.currency, locale)}</p>
          </div>
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('wallet')}</p>
            <p className="mt-3"><Id value={w.walletId} full className="break-all" /></p>
            <p className="mt-2 text-[12.5px] text-adm-faint">{w.ownerType}</p>
            <p className="mt-2 text-[12.5px] text-adm-mute">{t(`source.${w.source === 'CONFIGURED' ? 'configured' : 'chosen'}`)}</p>
          </div>
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('state')}</p>
            <div className="mt-3 space-y-1.5">
              <Status value={w.valid ? 'TRUE' : 'FALSE'} tone={w.valid ? 'ok' : 'bad'} label={w.valid ? t('valid') : t('invalid')} />
              <br />
              <Status value={w.found ? 'TRUE' : 'FALSE'} tone={w.found ? 'ok' : 'bad'} label={w.found ? t('found') : t('notFound')} />
            </div>
          </div>
        </div>
      ) : (
        <Notice tone="warn" title={t('missingTitle')}>
          {t('missingText')}
        </Notice>
      )}
      {w && (
        <div className="mt-8 border-t border-adm-line pt-6">
          <h3 className="text-[14px] font-semibold text-adm-ink">{t('choose.title')}</h3>
          <p className="mt-1.5 max-w-[60ch] text-[13px] text-adm-mute">{t('choose.text')}</p>
          {fixedByServer ? (
            <div className="mt-4">
              <Notice tone="info" title={t('choose.fixedTitle')}>{t('choose.fixedText')}</Notice>
            </div>
          ) : (
            <div className="mt-4">
              <Button write variant="primary" onClick={() => setConfirm(true)}>
                {w.configured ? t('choose.replace') : t('choose.set')}
              </Button>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={w?.configured ? t('choose.replaceTitle') : t('choose.setTitle')}
        description={t('choose.confirmText')}
        confirmLabel={w?.configured ? t('choose.replace') : t('choose.set')}
        reason="none"
        onConfirm={async () => {
          await post('/api/v1/admin/payments/platform-wallet')
        }}
        onDone={() => {
          toast.success(t('choose.done'))
          q.reload()
        }}
      >
        {w?.configured && <Notice tone="warn">{t('choose.replaceWarning')}</Notice>}
      </ConfirmDialog>
    </Panel>
  )
}

function Debts() {
  const t = useTranslations('admin.money.debts')
  const locale = useLocale()
  const options = useStatusOptions(['PENDING', 'OPEN', 'REPAID', 'CANCELLED'])
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options }]
  const actions: ActionDef<Row>[] = [
    { id: 'assign', label: t('actions.assign'), show: (r) => r.status === 'PENDING', title: t('actions.assignTitle'), text: t('actions.assignText'), confirmLabel: t('actions.assign'), success: t('actions.assignDone'), reason: 'required', reasonMin: 10, fields: [{ name: 'debtorId', label: t('actions.debtorId'), required: true, placeholder: 'UUID' }], run: (r, reason, v) => post(`/api/v1/billing/debts/${r.id}/assign`, { debtorId: v.debtorId.trim(), reason }) },
    { id: 'recovery', label: t('actions.recovery'), show: (r) => ['PENDING', 'OPEN'].includes(r.status), title: t('actions.recoveryTitle'), text: t('actions.recoveryText'), confirmLabel: t('actions.recovery'), success: t('actions.recoveryDone'), reason: 'none', run: (r) => post(`/api/v1/billing/debts/${r.id}/recovery`) },
    { id: 'writeoff', label: t('actions.writeOff'), tone: 'danger', show: (r) => ['PENDING', 'OPEN'].includes(r.status), title: t('actions.writeOffTitle'), text: t('actions.writeOffText'), confirmLabel: t('actions.writeOff'), success: t('actions.writeOffDone'), reason: 'required', reasonMin: 10, run: (r, reason) => post(`/api/v1/billing/debts/${r.id}/write-off`, { reason }) },
  ]
  return (
    <ResourceList<Row>
      path="/api/v1/billing/debts"
      paginate={false}
      fixedQuery={{ limit: 100 }}
      filters={filters}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      detailTitle={() => t('detail')}
      columns={[
        { key: 'id', header: t('cols.id'), cell: (r) => <Id value={r.id} /> },
        { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
        { key: 'kind', header: t('cols.kind'), hideBelow: 'md', cell: (r) => <span className="text-adm-mute">{pick(r, 'reason', 'kind', 'type') ?? '—'}</span> },
        { key: 'debtor', header: t('cols.debtor'), hideBelow: 'md', cell: (r) => <Id value={pick(r, 'debtorId', 'debtor_id')} /> },
        { key: 'amount', header: t('cols.amount'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(pick(r, 'amount', 'amountMinor'), pick(r, 'currency'), locale)}</span> },
        { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(pick(r, 'createdAt', 'created_at'), locale)}</span> },
      ]}
    />
  )
}

function Accounting() {
  const t = useTranslations('admin.money.accounting')
  const locale = useLocale()
  const options = useStatusOptions(['FAILED', 'SKIPPED', 'PENDING', 'POSTED', 'VALIDATED'])
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options, initial: 'FAILED' }]
  const actions: ActionDef<Row>[] = [
    { id: 'retry', label: t('actions.retry'), show: (r) => r.status === 'FAILED', title: t('actions.retryTitle'), text: t('actions.retryText'), confirmLabel: t('actions.retry'), success: t('actions.retryDone'), reason: 'none', run: (r) => post(`/api/v1/accounting/kernel-entries/${r.id}/retry`) },
  ]
  return (
    <ResourceList<Row>
      path="/api/v1/accounting/kernel-entries"
      paginate={false}
      fixedQuery={{ limit: 100 }}
      filters={filters}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      detailTitle={() => t('detail')}
      columns={[
        { key: 'id', header: t('cols.id'), cell: (r) => <Id value={r.id} /> },
        { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
        { key: 'fact', header: t('cols.fact'), hideBelow: 'md', cell: (r) => <span className="text-adm-mute">{pick(r, 'factType', 'fact_type', 'type', 'reference') ?? '—'}</span> },
        { key: 'reason', header: t('cols.reason'), cell: (r) => <span className="line-clamp-1 max-w-[320px] text-adm-mute">{pick(r, 'failureReason', 'failure_reason', 'reason', 'error') ?? '—'}</span> },
        { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(pick(r, 'createdAt', 'created_at'), locale)}</span> },
      ]}
    />
  )
}

export default function Money() {
  const t = useTranslations('admin.money')
  const [tab, setTab] = useState('escrows')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'escrows', label: t('tabs.escrows') }, { id: 'wallet', label: t('tabs.wallet') }, { id: 'debts', label: t('tabs.debts') }, { id: 'accounting', label: t('tabs.accounting') }, { id: 'cash', label: t('tabs.cash') }, { id: 'settlements', label: t('tabs.settlements') }, { id: 'statements', label: t('tabs.statements') }, { id: 'reconciliation', label: t('tabs.reconciliation') }]} />
        {tab === 'escrows' && <Escrows />}
        {tab === 'wallet' && <PlatformWallet />}
        {tab === 'debts' && <Debts />}
        {tab === 'accounting' && <Accounting />}
        {tab === 'cash' && <CashClosures />}
        {tab === 'settlements' && <UnpaidSettlements />}
        {tab === 'statements' && <Statements />}
        {tab === 'reconciliation' && <Reconciliation />}
      </div>
    </>
  )
}
