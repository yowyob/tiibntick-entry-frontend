'use client'

import { useTranslations } from 'next-intl'
import { PARCEL_RULE_FIELDS, parcelRulesCross } from '@/lib/admin/rules'
import RuleSetEditor from '../rules/RuleSetEditor'
import { Notice, PageHeader } from '../ui/Layout'

const GROUPS = [
  { id: 'fee', fields: ['recipientChangeFee', 'currency'] },
  { id: 'reminders', fields: ['firstEarlyReminderDay', 'secondEarlyReminderDay'] },
]

/** Règles colis : frais fixe de changement de destinataire après la collecte, et rappels au destinataire d'un colis gardé au relais. */
export default function ParcelRules() {
  const t = useTranslations('admin.parcelRules')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <RuleSetEditor
        path="/api/v1/admin/parcel-rules"
        namespace="admin.parcelRules"
        fields={PARCEL_RULE_FIELDS}
        groups={GROUPS}
        cross={parcelRulesCross}
        journalAction="PLATFORM_PARCEL_RULES_CHANGED"
        effectSeconds={20}
        before={<Notice tone="info">{t('scope')}</Notice>}
      />
    </>
  )
}
