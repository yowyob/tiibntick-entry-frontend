'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { get, getText, post, unwrap } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney } from '@/lib/admin/client/format'
import { MONEY_REASON_MIN, parseRemitted, reconciliationSummary, remittedAmountProblem, statementFileName, statementMonthProblem, varianceKind } from '@/lib/admin/money'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input } from '../ui/Field'
import { Notice, Panel } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status } from '../ui/Status'
import UuidField from '../pickers/UuidField'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const pick = (r: Row, ...keys: string[]) => keys.map((k) => r[k]).find((v) => v !== undefined && v !== null)

/** Comptage d'un livreur : ce qu'il doit remettre, puis la clôture avec le montant réellement remis. */
function CloseForCourier({ onDone }: { onDone: () => void }) {
  const t = useTranslations('admin.money.cashClosures.close')
  const locale = useLocale()
  const toast = useToast()
  const [courier, setCourier] = useState('')
  const [expected, setExpected] = useState<Row | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [looking, setLooking] = useState(false)
  const [error, setError] = useState<string>()
  const [confirm, setConfirm] = useState(false)

  const problem = amount.trim() === '' ? undefined : remittedAmountProblem(amount)

  async function look() {
    setLooking(true); setError(undefined); setExpected(null)
    try {
      setExpected(unwrap<Row>(await get('/api/v1/admin/cash-closures/expected', { courierActorId: courier.trim() })))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('lookFailed'))
    } finally { setLooking(false) }
  }

  async function close() {
    await post('/api/v1/admin/cash-closures', { courierActorId: courier.trim(), remittedAmount: parseRemitted(amount), note: note.trim() || undefined })
    toast.success(t('done'))
    setExpected(null); setAmount(''); setNote('')
    onDone()
  }

  return (
    <Panel title={t('title')} description={t('text')}>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <UuidField label={t('courier')} hint={t('courierHint')} value={courier} onChange={(v) => { setCourier(v); setExpected(null) }} kind="actor" />
        <Button onClick={look} loading={looking} disabled={!/^[0-9a-fA-F-]{36}$/.test(courier.trim())}>{t('look')}</Button>
      </div>
      {error && <div className="mt-4"><Notice tone="bad" title={t('lookFailed')}>{error}</Notice></div>}
      {expected && (
        <div className="mt-5 space-y-4">
          <Notice tone="info" title={t('expected', { amount: formatMoney(expected.expected, expected.currency, locale) })}>
            {t('lines', { count: Number(expected.lines ?? 0) })}
          </Notice>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('amount')} hint={t('amountHint')} inputMode="decimal" className="tnum" value={amount} error={problem ? t(`errors.${problem}`) : undefined} onChange={(e) => setAmount(e.target.value)} />
            <Input label={t('note')} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <Button write variant="primary" disabled={amount.trim() === '' || Boolean(problem)} onClick={() => setConfirm(true)}>{t('review')}</Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('confirmTitle')}
        description={t('confirmText')}
        confirmLabel={t('confirm')}
        reason="none"
        onConfirm={close}
      >
        <p className="tnum text-[13.5px]">{expected ? t('confirmSummary', { expected: formatMoney(expected.expected, expected.currency, locale), remitted: formatMoney(parseRemitted(amount), expected.currency, locale) }) : null}</p>
      </ConfirmDialog>
    </Panel>
  )
}

/** Clôtures de caisse des livreurs : l'écart noté (sous le seuil) ou la dette et le cas ouverts (au-dessus). */
export function CashClosures() {
  const t = useTranslations('admin.money.cashClosures')
  const locale = useLocale()
  const [epoch, setEpoch] = useState(0)
  const options = useStatusOptions(['NOTED', 'CASE_OPENED'])
  const filters: FilterDef[] = [{ key: 'status', label: t('filters.status'), type: 'select', options }]
  return (
    <div className="space-y-6">
      <CloseForCourier onDone={() => setEpoch((e) => e + 1)} />
      <ResourceList<Row>
        key={epoch}
        path="/api/v1/admin/cash-closures"
        filters={filters}
        rowKey={(r, i) => String(r.id ?? i)}
        detailTitle={() => t('detail')}
        columns={[
          { key: 'at', header: t('cols.at'), cell: (r) => <span className="text-adm-mute">{formatDateTime(pick(r, 'createdAt', 'created_at'), locale)}</span> },
          { key: 'courier', header: t('cols.courier'), cell: (r) => <Id value={pick(r, 'courierActorId')} /> },
          { key: 'expected', header: t('cols.expected'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(r.expected, r.currency, locale)}</span> },
          { key: 'remitted', header: t('cols.remitted'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(r.remitted, r.currency, locale)}</span> },
          { key: 'variance', header: t('cols.variance'), align: 'right', cell: (r) => <span className="tnum">{varianceKind(r.variance) === 'none' ? '—' : `${formatMoney(r.variance, r.currency, locale)} · ${t(`varianceKind.${varianceKind(r.variance)}`)}`}</span> },
          { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
          { key: 'debt', header: t('cols.debt'), hideBelow: 'lg', cell: (r) => <Id value={r.debtId} /> },
        ]}
      />
    </div>
  )
}

/** Règlements restés impayés : le réglé à la main (espèces, hors plateforme) se note avec une référence. */
export function UnpaidSettlements() {
  const t = useTranslations('admin.money.settlements')
  const locale = useLocale()
  const filters: FilterDef[] = [
    { key: 'type', label: t('filters.type'), type: 'select', options: [{ value: '', label: t('filters.anyType') }, ...['RELAY_DEPOSIT', 'AGENCY_SHARE', 'DELIVERY', 'CANCELLATION_FEE'].map((v) => ({ value: v, label: v }))] },
    { key: 'olderThanDays', label: t('filters.olderThanDays'), type: 'text', placeholder: '7' },
  ]
  const actions: ActionDef<Row>[] = [
    {
      id: 'markPaid', label: t('actions.markPaid'), title: t('actions.markPaidTitle'), text: t('actions.markPaidText'), confirmLabel: t('actions.markPaid'), success: t('actions.markPaidDone'),
      reason: 'required', reasonMin: MONEY_REASON_MIN,
      run: (r, note) => post(`/api/v1/admin/settlements/${r.id}/mark-paid`, undefined, { note }),
    },
  ]
  return (
    <ResourceList<Row>
      path="/api/v1/admin/settlements/unpaid"
      filters={filters}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      detailTitle={() => t('detail')}
      columns={[
        { key: 'type', header: t('cols.type'), cell: (r) => <span className="text-adm-mute">{r.referenceType ?? '—'}</span> },
        { key: 'ref', header: t('cols.reference'), cell: (r) => <Id value={r.referenceId} /> },
        { key: 'amount', header: t('cols.amount'), align: 'right', cell: (r) => <span className="tnum">{formatMoney(r.amount, r.currency, locale)}</span> },
        { key: 'age', header: t('cols.age'), align: 'right', cell: (r) => <span className="tnum">{t('days', { count: Number(r.ageDays ?? 0) })}</span> },
        { key: 'reminders', header: t('cols.reminders'), align: 'right', hideBelow: 'md', cell: (r) => <span className="tnum">{Number(r.reminders ?? 0)}</span> },
        { key: 'payee', header: t('cols.payee'), hideBelow: 'lg', cell: (r) => <Id value={r.payeeUserId} /> },
      ]}
    />
  )
}

/** Contrôle Core ↔ Kernel : lancé chaque nuit (03:30) ; ici, à la demande. Un écart ouvre un cas d'argent, jamais deux. */
export function Reconciliation() {
  const t = useTranslations('admin.money.reconciliation')
  const [confirm, setConfirm] = useState(false)
  const [result, setResult] = useState<ReturnType<typeof reconciliationSummary> | null>(null)
  return (
    <Panel title={t('title')} description={t('text')} actions={<Button write variant="primary" onClick={() => setConfirm(true)}>{t('run')}</Button>}>
      {result ? (
        <Notice tone={result.gaps > 0 ? 'warn' : 'ok'} title={result.gaps > 0 ? t('gaps', { count: result.gaps }) : t('clean')}>
          {t('checked', { escrows: result.escrowsChecked, cash: result.cashChecked })}
        </Notice>
      ) : (
        <p className="text-[13px] text-adm-mute">{t('never')}</p>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('confirmTitle')}
        description={t('confirmText')}
        confirmLabel={t('run')}
        reason="none"
        onConfirm={async () => setResult(reconciliationSummary(await post('/api/v1/admin/reconciliation/run')))}
      />
    </Panel>
  )
}

/** Relevé mensuel d'une personne ou d'une organisation : ce qui lui a été payé, ce qui reste dû, la commission prélevée. */
export function Statements() {
  const t = useTranslations('admin.money.statements')
  const locale = useLocale()
  const toast = useToast()
  const [party, setParty] = useState('')
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const [data, setData] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const problem = statementMonthProblem(month)
  const ready = /^[0-9a-fA-F-]{36}$/.test(party.trim()) && !problem

  async function read() {
    setBusy(true); setError(undefined)
    try {
      setData(unwrap<Row>(await get('/api/v1/admin/statements', { partyId: party.trim(), month: month.trim() })))
    } catch (e) {
      setData(null); setError(e instanceof Error ? e.message : t('failed'))
    } finally { setBusy(false) }
  }
  async function csv() {
    try {
      const text = await getText('/api/v1/admin/statements.csv', { partyId: party.trim(), month: month.trim() })
      const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url; a.download = statementFileName(party.trim(), month.trim()); a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t('failed'))
    }
  }
  const lines: Row[] = Array.isArray(data?.lines) ? data!.lines : []
  return (
    <Panel title={t('title')} description={t('text')}>
      <div className="grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <UuidField label={t('party')} hint={t('partyHint')} value={party} onChange={(v) => { setParty(v); setData(null) }} kind="actor" />
        <Input label={t('month')} placeholder="2026-12" value={month} error={problem ? t(`errors.${problem}`) : undefined} onChange={(e) => { setMonth(e.target.value); setData(null) }} />
        <Button onClick={read} loading={busy} disabled={!ready}>{t('read')}</Button>
      </div>
      {error && <div className="mt-4"><Notice tone="bad" title={t('failed')}>{error}</Notice></div>}
      {data && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div><p className="text-[12px] uppercase tracking-[0.1em] text-adm-faint">{t('paid')}</p><p className="tnum mt-1 text-[22px]">{formatMoney(data.totalPaid, data.currency, locale)}</p></div>
            <div><p className="text-[12px] uppercase tracking-[0.1em] text-adm-faint">{t('unpaid')}</p><p className="tnum mt-1 text-[22px]">{formatMoney(data.totalUnpaid, data.currency, locale)}</p></div>
            <div><p className="text-[12px] uppercase tracking-[0.1em] text-adm-faint">{t('commission')}</p><p className="tnum mt-1 text-[22px]">{formatMoney(data.totalCommission, data.currency, locale)}</p></div>
          </div>
          {lines.length === 0 ? (
            <p className="text-[13px] text-adm-mute">{t('noLines')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-adm-faint"><tr><th className="py-1.5 pr-3">{t('cols.at')}</th><th className="pr-3">{t('cols.type')}</th><th className="pr-3">{t('cols.reference')}</th><th className="pr-3 text-right">{t('cols.amount')}</th><th className="pr-3 text-right">{t('cols.commission')}</th><th>{t('cols.status')}</th></tr></thead>
                <tbody>{lines.map((l, i) => (
                  <tr key={String(l.settlementId ?? i)} className="border-t border-adm-line">
                    <td className="py-1.5 pr-3 text-adm-mute">{formatDateTime(l.at, locale)}</td>
                    <td className="pr-3">{l.referenceType ?? '—'}</td>
                    <td className="pr-3"><Id value={l.referenceId} /></td>
                    <td className="tnum pr-3 text-right">{formatMoney(l.amount, l.currency, locale)}</td>
                    <td className="tnum pr-3 text-right">{formatMoney(l.commission, l.currency, locale)}</td>
                    <td><Status value={l.status} /></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end"><Button variant="secondary" onClick={csv}>{t('csv')}</Button></div>
        </div>
      )}
    </Panel>
  )
}
