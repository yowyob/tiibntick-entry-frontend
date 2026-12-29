'use client'

import { useTranslations } from 'next-intl'
import { MONEY_RULE_FIELDS } from '@/lib/admin/rules'
import RuleSetEditor from '../rules/RuleSetEditor'
import { Notice, PageHeader } from '../ui/Layout'

const GROUPS = [
  { id: 'cash', fields: ['cashVarianceThreshold', 'cashRemitDeadlineHours'] },
  { id: 'shares', fields: ['agencySharePercent', 'cancellationFeePercent'] },
  { id: 'cod', fields: ['codMaxAmount', 'unpaidReminderDays'] },
]

/** Règles réglables : MoneyRules. Chaque modification demande un motif et s'inscrit au journal immuable. */
export default function MoneyRules() {
  const t = useTranslations('admin.moneyRules')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <RuleSetEditor
        path="/api/v1/admin/money-rules"
        namespace="admin.moneyRules"
        fields={MONEY_RULE_FIELDS}
        groups={GROUPS}
        journalAction="PLATFORM_MONEY_RULES_CHANGED"
        effectSeconds={20}
        before={<Notice tone="info" title={t('howTitle')}>{t('how')}</Notice>}
      />
    </>
  )
}
