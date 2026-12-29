'use client'

import { useTranslations } from 'next-intl'
import { MARKET_RULE_FIELDS } from '@/lib/admin/rules'
import RuleSetEditor from '../rules/RuleSetEditor'
import { Notice, PageHeader } from '../ui/Layout'

const GROUPS = [
  { id: 'commission', fields: ['commissionRate'] },
  { id: 'quotes', fields: ['quoteExpiryDays'] },
]

/** Règles réglables : MarketRules. Chaque modification demande un motif et s'inscrit au journal immuable. */
export default function MarketRules() {
  const t = useTranslations('admin.marketRules')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <RuleSetEditor
        path="/api/v1/admin/market-rules"
        namespace="admin.marketRules"
        fields={MARKET_RULE_FIELDS}
        groups={GROUPS}
        journalAction="PLATFORM_MARKET_RULES_CHANGED"
        effectSeconds={20}
        before={<Notice tone="info" title={t('howTitle')}>{t('how')}</Notice>}
      />
    </>
  )
}
