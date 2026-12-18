'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { Campaigns, ContractsAndQuotes, Indicators, Orders } from './Marketplace'
import { Notice, PageHeader } from '../ui/Layout'
import Tabs from '../ui/Tabs'

function Shell({ page, children }: { page: 'orders' | 'campaigns' | 'contracts' | 'stats'; children: ReactNode }) {
  const t = useTranslations('admin.marketPages')
  const m = useTranslations('admin.marketplace')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t(`${page}.title`)} description={t(`${page}.description`)} />
      <div className="space-y-6">
        <Notice tone="info">{m('scopeNote')}</Notice>
        {children}
      </div>
    </>
  )
}

export const MarketOrders = () => (
  <Shell page="orders">
    <Orders />
  </Shell>
)
export const MarketCampaigns = () => (
  <Shell page="campaigns">
    <Campaigns />
  </Shell>
)
export const MarketStats = () => (
  <Shell page="stats">
    <Indicators />
  </Shell>
)
export function MarketContracts() {
  const m = useTranslations('admin.marketplace')
  const [tab, setTab] = useState<'contracts' | 'quotes'>('contracts')
  return (
    <Shell page="contracts">
      <Tabs value={tab} onChange={(v) => setTab(v as 'contracts' | 'quotes')} items={[{ id: 'contracts', label: m('tabs.contracts') }, { id: 'quotes', label: m('tabs.quotes') }]} />
      <ContractsAndQuotes what={tab} />
    </Shell>
  )
}
