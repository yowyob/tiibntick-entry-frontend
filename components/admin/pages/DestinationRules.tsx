'use client'

import { useTranslations } from 'next-intl'
import { DESTINATION_RULE_FIELDS } from '@/lib/admin/rules'
import RuleSetEditor from '../rules/RuleSetEditor'
import { Notice, PageHeader } from '../ui/Layout'

const GROUPS = [
  { id: 'route', fields: ['referenceSpeedKmh', 'maxRoadFactor'] },
  { id: 'fee', fields: ['minimumFee'] },
  { id: 'answer', fields: ['consentMinutes'] },
]

/** Changement de lieu après la collecte : comment le supplément est calculé et le temps laissé au livreur pour répondre. */
export default function DestinationRules() {
  const t = useTranslations('admin.destinationRules')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <RuleSetEditor
        path="/api/v1/admin/destination-change-rules"
        namespace="admin.destinationRules"
        fields={DESTINATION_RULE_FIELDS}
        groups={GROUPS}
        journalAction="PLATFORM_DESTINATION_CHANGE_RULES_CHANGED"
        effectSeconds={20}
        before={<Notice tone="info" title={t('howTitle')}>{t('how')}</Notice>}
      />
    </>
  )
}
