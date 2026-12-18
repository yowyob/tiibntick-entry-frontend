'use client'

import { AsyncBlock, ErrorState, SkeletonLines } from '../ui/States'
import { ArrowUpRight, CircleAlert, Wallet } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import BarList from '../BarList'
import { Link } from '@/i18n/navigation'
import { get, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney, formatNumber } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import Button from '../ui/Button'
import { EmptyState, Notice, PageHeader, Panel, Skeleton, Stat, StatRow } from '../ui/Layout'
import { Id } from '../ui/Misc'

type MarketStats = { announcementsByStatus?: Record<string, number>; announcementsTotal?: number; deliveriesByStatus?: Record<string, number>; deliveriesTotal?: number }
type GoStats = { freelancersByStatus?: Record<string, number>; freelancersTotal?: number; clientsByStatus?: Record<string, number>; clientsTotal?: number; relayPointsByStatus?: Record<string, number>; relayPointsTotal?: number }
type Wallet = { configured?: boolean; walletId?: string; valid?: boolean; found?: boolean; balance?: number | string; ownerType?: string; hint?: string; currency?: string }

export default function Overview() {
  const t = useTranslations('admin.overview')
  const c = useTranslations('admin.common')
  const locale = useLocale()
  const market = useQuery(async () => unwrap<MarketStats>(await get('/api/v1/admin/deliveries/stats')), [])
  const go = useQuery(async () => unwrap<GoStats>(await get('/api/v1/admin/tnt-go-freelancer/dashboard/stats')), [])
  const wallet = useQuery(async () => unwrap<Wallet>(await get('/api/v1/admin/payments/platform-wallet')), [])
  const audit = useQuery(async () => unwrapList<Record<string, any>>(await get('/api/v1/admin/audit', { size: 7, page: 0 })), [])

  const n = (v: unknown) => formatNumber(v, locale)
  const pendingCouriers = go.data?.freelancersByStatus?.PENDING ?? 0
  const pendingRelays = go.data?.relayPointsByStatus?.PENDING ?? 0
  const today = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'full' }).format(new Date())

  const queue = [
    { key: 'couriers', count: pendingCouriers, href: '/admin/couriers?status=PENDING' },
    { key: 'relays', count: pendingRelays, href: '/admin/relay-points?status=PENDING' },
  ].filter((q) => q.count > 0)

  return (
    <>
      <PageHeader eyebrow={<span className="capitalize">{today}</span>} title={t('title')} description={t('description')} />

      <div className="space-y-6">
        <StatRow>
          <Stat index={0} label={t('stats.deliveries')} value={market.loading && !market.data ? <Skeleton className="h-10 w-20" /> : n(market.data?.deliveriesTotal ?? 0)} hint={t('stats.deliveriesHint')} />
          <Stat index={1} label={t('stats.announcements')} value={market.loading && !market.data ? <Skeleton className="h-10 w-20" /> : n(market.data?.announcementsTotal ?? 0)} hint={t('stats.announcementsHint')} />
          <Stat index={2} label={t('stats.couriers')} value={go.loading && !go.data ? <Skeleton className="h-10 w-20" /> : n(go.data?.freelancersTotal ?? 0)} hint={pendingCouriers ? t('stats.pending', { count: pendingCouriers }) : t('stats.couriersHint')} accent={pendingCouriers > 0} />
          <Stat index={3} label={t('stats.relays')} value={go.loading && !go.data ? <Skeleton className="h-10 w-20" /> : n(go.data?.relayPointsTotal ?? 0)} hint={pendingRelays ? t('stats.pending', { count: pendingRelays }) : t('stats.relaysHint')} accent={pendingRelays > 0} />
        </StatRow>

        {(market.error || go.error) && (
          <Notice tone="warn" title={c('partialLoad')} action={<Button size="sm" onClick={() => { market.reload(); go.reload() }}>{c('retry')}</Button>}>
            {c('partialLoadText')}
          </Notice>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <Panel index={1} title={t('queue.title')} description={t('queue.description')} className="lg:col-span-1">
            <ul className="-my-1 divide-y divide-adm-hair">
              {queue.map((q) => (
                <li key={q.key}>
                  <Link href={q.href} className="group flex items-center justify-between gap-4 py-3.5">
                    <span className="min-w-0">
                      <span className="block text-[14px] font-medium text-adm-ink">{t(`queue.${q.key}`)}</span>
                      <span className="block text-[12.5px] text-adm-faint">{t(`queue.${q.key}Hint`)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="tnum rounded-md bg-adm-accent px-2 py-0.5 text-[12px] font-semibold text-white">{q.count}</span>
                      <ArrowUpRight size={15} className="text-adm-faint transition-colors group-hover:text-adm-ink" />
                    </span>
                  </Link>
                </li>
              ))}
              {wallet.data && wallet.data.configured === false && (
                <li>
                  <Link href="/admin/money" className="group flex items-center justify-between gap-4 py-3.5">
                    <span className="flex min-w-0 items-start gap-2.5">
                      <CircleAlert size={15} className="mt-0.5 shrink-0 text-adm-warn" />
                      <span>
                        <span className="block text-[14px] font-medium text-adm-ink">{t('queue.wallet')}</span>
                        <span className="block text-[12.5px] text-adm-faint">{t('queue.walletHint')}</span>
                      </span>
                    </span>
                    <ArrowUpRight size={15} className="text-adm-faint transition-colors group-hover:text-adm-ink" />
                  </Link>
                </li>
              )}
            </ul>
            {!go.loading && !wallet.loading && queue.length === 0 && wallet.data?.configured !== false && (
              <EmptyState title={t('queue.emptyTitle')}>{t('queue.emptyText')}</EmptyState>
            )}
          </Panel>

          <Panel index={2} title={t('deliveriesByStatus')} className="lg:col-span-1">
            <AsyncBlock query={market}>{(d) => <BarList data={d?.deliveriesByStatus} />}</AsyncBlock>
          </Panel>

          <Panel index={3} title={t('announcementsByStatus')} className="lg:col-span-1">
            <AsyncBlock query={market}>{(d) => <BarList data={d?.announcementsByStatus} />}</AsyncBlock>
          </Panel>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Panel index={4} title={t('directory.title')} description={t('directory.description')}>
            <AsyncBlock query={go} skeleton={<SkeletonLines lines={6} />}>{() => (
            <div className="space-y-6">
              <div>
                <p className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('directory.couriers')}</p>
                <BarList data={go.data?.freelancersByStatus} />
              </div>
              <div>
                <p className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('directory.customers')}</p>
                <BarList data={go.data?.clientsByStatus} />
              </div>
            </div>
            )}</AsyncBlock>
          </Panel>

          <Panel index={5} title={t('wallet.title')} actions={<Link href="/admin/money" className="text-[12.5px] font-medium text-adm-mute hover:text-adm-ink">{c('open')} →</Link>}>
            {wallet.loading && !wallet.data ? (
              <SkeletonLines lines={3} />
            ) : wallet.error && !wallet.data ? (
              <ErrorState error={wallet.error} onRetry={wallet.reload} retrying={wallet.loading} />
            ) : wallet.data?.configured ? (
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('wallet.balance')}</p>
                <p className="tnum mt-2 font-adm-serif text-[36px] leading-none text-adm-ink">{formatMoney(wallet.data.balance, wallet.data.currency, locale)}</p>
                <div className="mt-4 flex items-center gap-2 text-[12.5px] text-adm-faint"><Wallet size={13} /> <Id value={wallet.data.walletId} /></div>
              </div>
            ) : (
              <Notice tone="warn" title={t('wallet.missingTitle')}>{wallet.data?.hint ?? t('wallet.missingText')}</Notice>
            )}
          </Panel>

          <Panel index={6} title={t('activity.title')} actions={<Link href="/admin/audit" className="text-[12.5px] font-medium text-adm-mute hover:text-adm-ink">{c('seeAll')} →</Link>} flush>
            {audit.loading && !audit.data ? (
              <SkeletonLines className="p-5" />
            ) : audit.error && !audit.data ? (
              <div className="p-5"><ErrorState error={audit.error} onRetry={audit.reload} retrying={audit.loading} /></div>
            ) : audit.data && audit.data.length > 0 ? (
              <ul className="divide-y divide-adm-hair">
                {audit.data.map((e, i) => (
                  <li key={e.id ?? i} className="px-5 py-3">
                    <p className="text-[13.5px] font-medium text-adm-ink">{e.action}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-adm-faint">
                      <span>{formatDateTime(e.occurred_at ?? e.occurredAt, locale)}</span>
                      {(e.object_id ?? e.objectId) && <Id value={e.object_id ?? e.objectId} />}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-5 text-[13.5px] text-adm-mute">{t('activity.empty')}</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
