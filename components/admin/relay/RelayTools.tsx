'use client'

import { ErrorState, SkeletonForm } from '../ui/States'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api, del, get, post, put, unwrap } from '@/lib/admin/client/api'
import { useToast } from '../ui/Toast'
import UuidField from '../pickers/UuidField'
import Button from '../ui/Button'
import { Input, Select } from '../ui/Field'
import { Notice, Panel, EmptyState } from '../ui/Layout'
import { JsonView } from '../ui/Misc'
import ConfirmDialog from '../ui/ConfirmDialog'

type Row = Record<string, any>
const P = '/api/v1/gofp/relay-point-profiles'
const num = (v: string) => (v.trim() === '' ? undefined : Number(v))
const PRICING = ['baseFee', 'pricePerKg', 'pricePerCbm', 'pricePerDay', 'gracePeriodDays', 'penaltyPerDay', 'fragileSurcharge', 'perishableSurcharge'] as const
const PLANS = ['BASIC', 'STANDARD', 'PREMIUM']
const PAYMENTS = ['MOBILE_MONEY', 'ORANGE_MONEY', 'CASH']

type Dialog = 'pricing' | 'subscribe' | 'cancel' | 'sync' | 'delete' | null

/**
 * Tarif de stockage, abonnement aux services et profil d'un point relais, à partir de la liste des relais : on choisit
 * le relais, on voit son tarif et son abonnement, puis on décide.
 */
export default function RelayTools() {
  const t = useTranslations('admin.relayPoints.tools')
  const c = useTranslations('admin.common')
  const toast = useToast()
  const [pick, setPick] = useState('')
  const [loaded, setLoaded] = useState<{ profile: Row; pricing?: Row; subscription?: Row; eligible?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error>()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [pricing, setPricing] = useState<Record<string, string>>({})
  const [plan, setPlan] = useState(PLANS[0])
  const [payment, setPayment] = useState(PAYMENTS[0])

  async function load(id = pick.trim()) {
    if (!id) return
    setBusy(true)
    setError(undefined)
    try {
      const profile = unwrap<Row>(await get(`${P}/${id}`))
      const core = profile.coreRelayPointId
      const [pr, sub, el] = await Promise.allSettled([get(`${P}/${id}/pricing`), core ? get(`/api/relay-points/${core}/subscription`) : Promise.reject(new Error('no core id')), core ? get(`/api/relay-points/${core}/subscription/eligible`) : Promise.reject(new Error('no core id'))])
      const pricingRow = pr.status === 'fulfilled' ? unwrap<Row>(pr.value) : undefined
      setLoaded({ profile, pricing: pricingRow, subscription: sub.status === 'fulfilled' ? unwrap<Row>(sub.value) : undefined, eligible: el.status === 'fulfilled' ? Boolean(unwrap(el.value)) : undefined })
      setPricing(Object.fromEntries(PRICING.map((k) => [k, pricingRow?.[k] != null ? String(pricingRow[k]) : ''])))
    } catch (e) {
      setLoaded(null)
      setError(e instanceof Error ? e : new Error(String(e)))
    } finally {
      setBusy(false)
    }
  }

  const id = loaded ? String(loaded.profile.id) : ''
  const core = loaded?.profile.coreRelayPointId ? String(loaded.profile.coreRelayPointId) : ''
  const done = async (message: string) => {
    toast.success(message)
    setDialog(null)
    await load(id)
  }

  return (
    <div className="space-y-6">
      <Notice tone="info">{t('note')}</Notice>
      <div className="flex items-end gap-3">
        <UuidField label={t('relay')} kind="relayPoint" value={pick} onChange={setPick} onPick={(item) => void load(item.id)} wrapperClassName="max-w-xl flex-1" />
        <Button variant="primary" disabled={!pick.trim() || busy} onClick={() => void load()}>
          {t('open')}
        </Button>
      </div>
      {busy && <SkeletonForm />}
      {!!error && !busy && <ErrorState error={error} onRetry={() => void load()} />}
      {!loaded && !busy && !error && <EmptyState title={t('emptyTitle')}>{t('emptyText')}</EmptyState>}
      {loaded && !busy && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title={t('pricing.title')} description={t('pricing.description')} actions={<Button write onClick={() => setDialog('pricing')}>{t('pricing.edit')}</Button>}>
            {loaded.pricing ? <JsonView value={loaded.pricing} /> : <p className="text-[13px] text-adm-mute">{t('pricing.none')}</p>}
          </Panel>
          <Panel
            title={t('subscription.title')}
            description={core ? t('subscription.description') : t('subscription.noCore')}
            actions={
              core ? (
                <div className="flex gap-2">
                  <Button write onClick={() => setDialog('subscribe')}>{t('subscription.subscribe')}</Button>
                  <Button write variant="danger" onClick={() => setDialog('cancel')}>{t('subscription.cancel')}</Button>
                </div>
              ) : undefined
            }
          >
            {loaded.subscription ? <JsonView value={{ ...loaded.subscription, eligible: loaded.eligible }} /> : <p className="text-[13px] text-adm-mute">{t('subscription.none')}</p>}
          </Panel>
          <Panel title={t('profile.title')} description={t('profile.description')} actions={<div className="flex gap-2"><Button write onClick={() => setDialog('sync')} disabled={!core}>{t('profile.sync')}</Button><Button write variant="danger" onClick={() => setDialog('delete')}>{t('profile.delete')}</Button></div>} className="lg:col-span-2">
            <JsonView value={loaded.profile} />
          </Panel>
        </div>
      )}

      {dialog === 'pricing' && (
        <ConfirmDialog
          open
          title={t('pricing.editTitle')}
          confirmLabel={c('save')}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await put(`${P}/${id}/pricing`, { ...Object.fromEntries(PRICING.map((k) => [k, num(pricing[k] ?? '')])), currency: pricing.currency || undefined })
          }}
          onDone={() => void done(t('pricing.done'))}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {PRICING.map((k) => (
              <Input key={k} type="number" label={t(`pricing.fields.${k}`)} value={pricing[k] ?? ''} onChange={(e) => setPricing((v) => ({ ...v, [k]: e.target.value }))} />
            ))}
            <Input label={t('pricing.fields.currency')} value={pricing.currency ?? ''} onChange={(e) => setPricing((v) => ({ ...v, currency: e.target.value }))} placeholder="XAF" />
          </div>
        </ConfirmDialog>
      )}
      {dialog === 'subscribe' && (
        <ConfirmDialog open title={t('subscription.subscribeTitle')} description={t('subscription.subscribeText')} confirmLabel={t('subscription.subscribe')} onClose={() => setDialog(null)} onConfirm={async () => { await post(`/api/relay-points/${core}/subscription`, { subscriptionType: plan, paymentMethod: payment }) }} onDone={() => void done(t('subscription.subscribeDone'))}>
          <Select label={t('subscription.plan')} value={plan} onChange={(e) => setPlan(e.target.value)}>
            {PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
          <Select label={t('subscription.payment')} value={payment} onChange={(e) => setPayment(e.target.value)}>
            {PAYMENTS.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </ConfirmDialog>
      )}
      {dialog === 'cancel' && <ConfirmDialog open tone="danger" title={t('subscription.cancelTitle')} description={t('subscription.cancelText')} confirmLabel={t('subscription.cancel')} onClose={() => setDialog(null)} onConfirm={async () => { await del(`/api/relay-points/${core}/subscription`) }} onDone={() => void done(t('subscription.cancelDone'))} />}
      {dialog === 'sync' && <ConfirmDialog open title={t('profile.syncTitle')} description={t('profile.syncText')} confirmLabel={t('profile.sync')} onClose={() => setDialog(null)} onConfirm={async () => { await post(`${P}/by-core-relay-point/${core}/sync-owner-contact`) }} onDone={() => void done(t('profile.syncDone'))} />}
      {dialog === 'delete' && <ConfirmDialog open tone="danger" title={t('profile.deleteTitle')} description={t('profile.deleteText')} confirmLabel={t('profile.delete')} onClose={() => setDialog(null)} onConfirm={async () => { await api('DELETE', `${P}/${id}`) }} onDone={() => { toast.success(t('profile.deleteDone')); setDialog(null); setLoaded(null); setPick('') }} />}
    </div>
  )
}
