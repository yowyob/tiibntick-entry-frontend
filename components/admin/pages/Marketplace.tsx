'use client'

import { AsyncBlock, ErrorState, SkeletonStats } from '../ui/States'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, get, post, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDate, formatDateTime, formatMoney, formatNumber } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import CaseBoard from '../cases/CaseBoard'
import type { ActionDef, FilterDef } from '../ResourceList'
import UuidField from '../pickers/UuidField'
import { useStatusOptions } from '../ResourceList'
import Button from '../ui/Button'
import { Notice, PageHeader, Stat, StatRow } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'

type Row = Record<string, any>
/** Routes d'administration de la place de marché (session de l'administrateur, motif obligatoire, journal immuable). */
const M = '/api/v1/admin/market'
const older = (a: Row, b: Row) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()
const is = (r: Row, ...s: string[]) => s.includes(String(r.status).toUpperCase())
const asRow = async (path: string) => unwrap<Row>(await get(path))

export function Listings({ setCount }: { setCount: (n: number) => void }) {
  const t = useTranslations('admin.marketplace.listings')
  const locale = useLocale()
  const act = (id: string, danger: boolean, show: (r: Row) => boolean, run: ActionDef<Row>['run'], reason: 'none' | 'required'): ActionDef<Row> => ({
    id, label: t(`actions.${id}`), tone: danger ? 'danger' : undefined, show, title: t(`actions.${id}Title`), text: t(`actions.${id}Text`), confirmLabel: t(`actions.${id}`), success: t(`actions.${id}Done`), reason, run,
  })
  const actions: ActionDef<Row>[] = [
    act('approve', false, (r) => is(r, 'PENDING_REVIEW'), (r) => post(`${M}/listings/${r.id}/approve`), 'none'),
    act('reject', true, (r) => is(r, 'PENDING_REVIEW'), (r, reason) => post(`${M}/listings/${r.id}/reject`, undefined, { reason }), 'required'),
    act('suspend', true, (r) => is(r, 'PUBLISHED'), (r, reason) => post(`${M}/listings/${r.id}/suspend`, undefined, { reason }), 'required'),
    act('unpublish', true, (r) => is(r, 'PUBLISHED'), (r, reason) => post(`${M}/listings/${r.id}/unpublish`, undefined, { reason }), 'required'),
    act('archive', true, (r) => is(r, 'PUBLISHED', 'SUSPENDED', 'REJECTED'), (r, reason) => del(`${M}/listings/${r.id}`, { reason }), 'required'),
  ]
  return (
    <CaseBoard<Row>
      path={`${M}/listings/pending-moderation`}
      sort={older}
      onLoaded={(rows) => setCount(rows.length)}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      drawerWidth="max-w-2xl"
      caseTitle={(r) => r.displayName ?? t('detail')}
      card={(r) => ({
        title: r.displayName ?? t('detail'),
        subtitle: r.tagline ?? r.description,
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('cols.type'), value: r.providerType ? <Tag>{r.providerType}</Tag> : '—' },
          { label: t('cols.cities'), value: Array.isArray(r.cities) && r.cities.length ? r.cities.join(', ') : '—' },
          { label: t('cols.provider'), value: <Id value={r.providerId} /> },
          { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      summary={(r) => [
        { label: t('cols.status'), value: <Status value={r.status} /> },
        { label: t('cols.type'), value: r.providerType ?? '—' },
        { label: t('cols.provider'), value: <Id value={r.providerId} /> },
        { label: t('cols.contact'), value: [r.contactEmail, r.contactPhone].filter(Boolean).join(' · ') || '—' },
        { label: t('cols.cities'), value: Array.isArray(r.cities) && r.cities.length ? r.cities.join(', ') : '—' },
        { label: t('cols.rating'), value: r.totalReviews ? `${formatNumber(r.averageRating, locale, 1)} (${r.totalReviews})` : '—' },
        { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
      ]}
      caseBody={(r) => <ListingOffers listingId={String(r.id)} />}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'listing', find: (id) => asRow(`${M}/listings/${id}`) }}
    />
  )
}

/** Les offres de service d'une annonce, que l'administrateur peut désactiver ou archiver. */
function ListingOffers({ listingId }: { listingId: string }) {
  const t = useTranslations('admin.marketplace.listings.offers')
  const locale = useLocale()
  const act = (id: 'deactivate' | 'archive', show: (r: Row) => boolean): ActionDef<Row> => ({
    id, label: t(id), tone: 'danger', show, title: t(`${id}Title`), text: t(`${id}Text`), confirmLabel: t(id), success: t(`${id}Done`), reason: 'required', run: (r, reason) => post(`${M}/service-offers/${r.id}/${id}`, undefined, { reason }),
  })
  return (
    <section className="space-y-3">
      <h3 className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('title')}</h3>
      <CaseBoard<Row>
        fetchRows={async () => unwrapList<Row>(await get(`${M}/listings/${listingId}/service-offers`))}
        actions={[act('deactivate', (r) => is(r, 'ACTIVE')), act('archive', (r) => !is(r, 'ARCHIVED'))]}
        rowKey={(r) => String(r.id)}
        emptyTitle={t('emptyTitle')}
        emptyText={t('emptyText')}
        drawerWidth="max-w-lg"
        caseTitle={(r) => r.name ?? t('detail')}
        card={(r) => ({
          title: r.name ?? t('detail'),
          subtitle: r.description,
          status: r.status,
          since: r.createdAt,
          meta: [
            { label: t('base'), value: formatMoney(r.basePriceXaf, 'XAF', locale) },
            { label: t('perKm'), value: formatMoney(r.perKmRateXaf, 'XAF', locale) },
            { label: t('maxWeight'), value: r.maxWeightKg ? `${r.maxWeightKg} kg` : '—' },
            { label: t('type'), value: r.serviceType ?? '—' },
          ],
        })}
      />
    </section>
  )
}

export function Reviews({ setCount }: { setCount: (n: number) => void }) {
  const t = useTranslations('admin.marketplace.reviews')
  const locale = useLocale()
  const act = (id: 'approve' | 'reject' | 'flag', danger: boolean, show: (r: Row) => boolean, reason: 'none' | 'required'): ActionDef<Row> => ({
    id, label: t(`actions.${id}`), tone: danger ? 'danger' : undefined, show, title: t(`actions.${id}Title`), text: t(`actions.${id}Text`), confirmLabel: t(`actions.${id}`), success: t(`actions.${id}Done`), reason,
    run: (r, why) => post(`${M}/reviews/${r.id}/${id}`, undefined, reason === 'required' ? { reason: why } : undefined),
  })
  const actions = [act('approve', false, (r) => !is(r, 'PUBLISHED', 'APPROVED'), 'none'), act('reject', true, (r) => !is(r, 'REJECTED'), 'required'), act('flag', true, (r) => is(r, 'PUBLISHED', 'APPROVED'), 'required')]
  return (
    <CaseBoard<Row>
      path={`${M}/reviews/pending`}
      sort={older}
      onLoaded={(rows) => setCount(rows.length)}
      actions={actions}
      rowKey={(r, i) => String(r.id ?? i)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={() => t('detail')}
      card={(r) => ({
        title: `${r.overall ?? '—'} / 5`,
        subtitle: r.comment,
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('cols.client'), value: <Id value={r.clientId} /> },
          { label: t('cols.provider'), value: <Id value={r.providerId} /> },
          { label: t('cols.punctuality'), value: r.punctuality ?? '—' },
          { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
        ],
      })}
      summary={(r) => [
        { label: t('cols.status'), value: <Status value={r.status} /> },
        { label: t('cols.overall'), value: `${r.overall ?? '—'} / 5` },
        { label: t('cols.punctuality'), value: r.punctuality ?? '—' },
        { label: t('cols.communication'), value: r.communication ?? '—' },
        { label: t('cols.packaging'), value: r.packaging ?? '—' },
        { label: t('cols.value'), value: r.value ?? '—' },
        { label: t('cols.created'), value: formatDateTime(r.createdAt, locale) },
      ]}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'review', find: (id) => asRow(`${M}/reviews/${id}`) }}
    />
  )
}

export function Campaigns() {
  const t = useTranslations('admin.marketplace.campaigns')
  const locale = useLocale()
  const filters: FilterDef[] = [{ key: 'scope', label: t('scope'), type: 'select', options: [{ value: '', label: t('all') }, { value: 'active', label: t('active') }] }]
  const act = (id: 'pause' | 'end', show: (r: Row) => boolean): ActionDef<Row> => ({
    id, label: t(id), tone: 'danger', show, title: t(`${id}Title`), text: t(`${id}Text`), confirmLabel: t(id), success: t(`${id}Done`), reason: 'required', run: (r, reason) => post(`${M}/campaigns/${r.id}/${id}`, undefined, { reason }),
  })
  return (
    <CaseBoard<Row>
      filters={filters}
      fetchRows={async (f) => unwrapList<Row>(await get(`${M}/campaigns${f.scope === 'active' ? '/active' : ''}`))}
      actions={[act('pause', (r) => is(r, 'ACTIVE')), act('end', (r) => is(r, 'ACTIVE', 'PAUSED'))]}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => r.name ?? t('detail')}
      card={(r) => ({
        title: r.name ?? t('detail'),
        subtitle: r.promoCode ? `${t('code')} ${r.promoCode}` : undefined,
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('type'), value: r.type ?? '—' },
          { label: t('discount'), value: r.discountValue != null ? `${r.discountValue} ${r.discountType ?? ''}` : '—' },
          { label: t('usage'), value: r.maxUsage ? `${r.usageCount ?? 0} / ${r.maxUsage}` : String(r.usageCount ?? 0) },
          { label: t('ends'), value: r.endDate ? formatDate(r.endDate, locale) : '—' },
        ],
      })}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'campaign', find: (id) => asRow(`${M}/campaigns/${id}`) }}
    />
  )
}

const ORDER_STATUS = ['DRAFT', 'CONFIRMED', 'PAID', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUND_REQUESTED', 'REFUNDED']
export function Orders() {
  const t = useTranslations('admin.marketplace.orders')
  const locale = useLocale()
  const options = useStatusOptions(ORDER_STATUS)
  options.shift()
  const filters: FilterDef[] = [{ key: 'status', label: t('status'), type: 'select', options, initial: 'CONFIRMED' }]
  const cancel: ActionDef<Row> = { id: 'cancel', label: t('cancel'), tone: 'danger', show: (r) => !is(r, 'CANCELLED', 'REFUNDED', 'COMPLETED'), title: t('cancelTitle'), text: t('cancelText'), confirmLabel: t('cancel'), success: t('cancelDone'), reason: 'required', run: (r, reason) => post(`${M}/orders/${r.id}/cancel`, undefined, { reason }) }
  // Remboursement refusé par le prestataire ou resté sans décision : l'administrateur tranche (D-372). Le motif est obligatoire.
  const ruling = (grant: boolean): ActionDef<Row> => ({
    id: grant ? 'refundGrant' : 'refundDeny', label: t(grant ? 'refundGrant' : 'refundDeny'), tone: grant ? 'primary' : 'danger',
    show: (r) => is(r, 'REFUND_REQUESTED'), title: t(grant ? 'refundGrantTitle' : 'refundDenyTitle'), text: t(grant ? 'refundGrantText' : 'refundDenyText'),
    confirmLabel: t(grant ? 'refundGrant' : 'refundDeny'), success: t(grant ? 'refundGrantDone' : 'refundDenyDone'), reason: 'required',
    run: (r, reason) => post(`${M}/orders/${r.id}/refund-ruling`, { grant, reason }),
  })
  return (
    <CaseBoard<Row>
      filters={filters}
      fetchRows={async (f) => unwrapList<Row>(await get(`${M}/orders/by-status/${f.status || 'CONFIRMED'}`))}
      sort={older}
      actions={[ruling(true), ruling(false), cancel]}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      caseTitle={(r) => `${r.pickupCity ?? '—'} → ${r.deliveryCity ?? '—'}`}
      card={(r) => ({
        title: `${r.pickupCity ?? '—'} → ${r.deliveryCity ?? '—'}`,
        subtitle: r.transactionRef,
        status: r.status,
        since: r.createdAt,
        meta: [
          { label: t('amount'), value: formatMoney(r.totalAmountXaf, 'XAF', locale) },
          { label: t('weight'), value: r.weightKg != null ? `${r.weightKg} kg` : '—' },
          { label: t('client'), value: <Id value={r.clientId} /> },
          { label: t('provider'), value: <Id value={r.providerId} /> },
        ],
      })}
      lookup={{ label: t('lookup'), placeholder: 'UUID', picker: 'order', find: (id) => asRow(`${M}/orders/${id}`) }}
    />
  )
}

/** Contrats et devis : le Core ne les liste que par marchand, prestataire ou client ; on choisit la personne dans la liste. */
export function ContractsAndQuotes({ what }: { what: 'contracts' | 'quotes' }) {
  // Les clés vivent sous admin.marketplace.contracts / .quotes ; le traducteur est choisi selon l'écran.
  const tc = useTranslations('admin.marketplace.contracts')
  const tq = useTranslations('admin.marketplace.quotes')
  const locale = useLocale()
  const contracts = what === 'contracts'
  const x = contracts ? tc : tq
  const parties = contracts ? ['merchant', 'provider'] : ['client', 'provider']
  const filters: FilterDef[] = [
    { key: 'by', label: x('by'), type: 'select', options: parties.map((p) => ({ value: p, label: x(`parties.${p}`) })), initial: parties[0] },
    { key: 'party', label: x('party'), type: 'uuid', picker: (v) => (v.by === 'provider' ? 'provider' : 'client') },
  ]
  const end: ActionDef<Row> = contracts
    ? { id: 'terminate', label: x('terminate'), tone: 'danger', show: (r) => is(r, 'ACTIVE', 'SUSPENDED', 'NEGOTIATING', 'AWAITING_SIGNATURES'), title: x('terminateTitle'), text: x('terminateText'), confirmLabel: x('terminate'), success: x('terminateDone'), reason: 'required', run: (r, reason) => post(`${M}/contracts/${r.id}/terminate`, undefined, { reason }) }
    : { id: 'cancel', label: x('cancel'), tone: 'danger', show: (r) => is(r, 'PENDING', 'RESPONDED'), title: x('cancelTitle'), text: x('cancelText'), confirmLabel: x('cancel'), success: x('cancelDone'), reason: 'required', run: (r, reason) => post(`${M}/quote-requests/${r.id}/cancel`, undefined, { reason }) }
  return (
    <CaseBoard<Row>
      key={what}
      filters={filters}
      fetchRows={async (f) => (f.party ? unwrapList<Row>(await get(`${M}/${contracts ? 'contracts' : 'quote-requests'}/by-${f.by}/${f.party}`)) : [])}
      actions={[end]}
      rowKey={(r) => String(r.id)}
      emptyTitle={x('emptyTitle')}
      emptyText={x('emptyText')}
      caseTitle={() => x('detail')}
      card={(r) =>
        contracts
          ? { title: `${x('contract')} ${String(r.id).slice(0, 8)}`, subtitle: `${formatDate(r.startDate, locale)} → ${formatDate(r.endDate, locale)}`, status: r.status, since: r.createdAt, meta: [{ label: x('discount'), value: `${r.baseDiscountPct ?? 0} %` }, { label: x('executed'), value: formatNumber(r.totalOrdersExecuted ?? 0, locale) }, { label: x('amount'), value: formatMoney(r.totalAmountXaf, 'XAF', locale) }, { label: x('merchant'), value: <Id value={r.merchantId} /> }] }
          : { title: `${r.pickupCity ?? '—'} → ${r.deliveryCity ?? '—'}`, subtitle: r.notes, status: r.status, since: r.createdAt, meta: [{ label: x('weight'), value: r.weightKg != null ? `${r.weightKg} kg` : '—' }, { label: x('distance'), value: r.distanceKm != null ? `${r.distanceKm} km` : '—' }, { label: x('responses'), value: Array.isArray(r.responses) ? r.responses.length : 0 }, { label: x('expires'), value: r.expiresAt ? formatDateTime(r.expiresAt, locale) : '—' }] }
      }
      lookup={{ label: x('lookup'), placeholder: 'UUID', picker: 'noList', find: (id) => asRow(`${M}/${contracts ? 'contracts' : 'quote-requests'}/${id}`) }}
    />
  )
}

export function Indicators() {
  const t = useTranslations('admin.marketplace.stats')
  const locale = useLocale()
  const q = useQuery(async () => unwrap<Row>(await get(`${M}/stats/overview`)), [])
  const [provider, setProvider] = useState('')
  const [asked, setAsked] = useState('')
  const p = useQuery(async () => (asked ? unwrap<Row>(await get(`${M}/stats/provider/${asked}`)) : undefined), [asked])
  return (
    <div className="space-y-8">
      <AsyncBlock query={q} skeleton={<SkeletonStats />}>
        {(stats) => (
          <StatRow>
            <Stat label={t('listings')} value={formatNumber(stats?.totalListings ?? 0, locale)} />
            <Stat label={t('orders')} value={formatNumber(stats?.totalOrders ?? 0, locale)} />
            <Stat label={t('completed')} value={formatNumber(stats?.completedOrders ?? 0, locale)} />
          </StatRow>
        )}
      </AsyncBlock>
      <section className="space-y-4">
        <h3 className="text-[15px] font-medium text-adm-ink">{t('providerTitle')}</h3>
        <div className="flex items-end gap-3">
          <UuidField label={t('provider')} kind="provider" value={provider} onChange={setProvider} wrapperClassName="max-w-md flex-1" />
          <Button variant="primary" disabled={!provider.trim()} onClick={() => setAsked(provider.trim())}>{t('show')}</Button>
        </div>
        {asked && (p.loading ? (
          <SkeletonStats count={2} />
        ) : p.error ? (
          <ErrorState error={p.error} onRetry={p.reload} />
        ) : (
          <StatRow>
            <Stat label={t('orders')} value={formatNumber(p.data?.totalOrders ?? 0, locale)} />
            <Stat label={t('revenue')} value={formatMoney(p.data?.totalRevenue ?? 0, 'XAF', locale)} />
          </StatRow>
        ))}
      </section>
    </div>
  )
}

export default function Marketplace() {
  const t = useTranslations('admin.marketplace')
  const [tab, setTab] = useState('listings')
  const [counts, setCounts] = useState<{ listings?: number; reviews?: number }>({})
  const set = (k: 'listings' | 'reviews') => (n: number) => setCounts((c) => (c[k] === n ? c : { ...c, [k]: n }))
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Notice tone="info">{t('scopeNote')}</Notice>
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: 'listings', label: t('tabs.listings'), count: counts.listings },
            { id: 'reviews', label: t('tabs.reviews'), count: counts.reviews },
          ]}
        />
        <div hidden={tab !== 'listings'}><Listings setCount={set('listings')} /></div>
        <div hidden={tab !== 'reviews'}><Reviews setCount={set('reviews')} /></div>
      </div>
    </>
  )
}
