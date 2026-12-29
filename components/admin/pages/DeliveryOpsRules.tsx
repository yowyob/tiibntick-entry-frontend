'use client'

import { useTranslations } from 'next-intl'
import { DELIVERY_OPS_RULE_FIELDS } from '@/lib/admin/rules'
import RuleSetEditor from '../rules/RuleSetEditor'
import { Notice, PageHeader } from '../ui/Layout'

const GROUPS = [
  { id: 'proof', fields: ['proofRequired'] },
  { id: 'matching', fields: ['matchingMaxNotified'] },
  { id: 'value', fields: ['declaredValueIdentityThreshold', 'compensationCap', 'currency'] },
]

/** Règles réglables : DeliveryOpsRules. Chaque modification demande un motif et s'inscrit au journal immuable. */
export default function DeliveryOpsRules() {
  const t = useTranslations('admin.deliveryOpsRules')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <RuleSetEditor
        path="/api/v1/admin/delivery-ops-rules"
        namespace="admin.deliveryOpsRules"
        fields={DELIVERY_OPS_RULE_FIELDS}
        groups={GROUPS}
        journalAction="PLATFORM_DELIVERY_OPS_RULES_CHANGED"
        effectSeconds={20}
        before={<Notice tone="info" title={t('howTitle')}>{t('how')}</Notice>}
      />
    </>
  )
}
