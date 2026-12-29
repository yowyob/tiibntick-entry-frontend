'use client'

import { useTranslations } from 'next-intl'
import { HANDOVER_RULE_FIELDS, handoverRulesCross } from '@/lib/admin/rules'
import RuleSetEditor from '../rules/RuleSetEditor'
import { Notice } from '../ui/Layout'

const GROUPS = [
  { id: 'limits', fields: ['maxAttempts', 'blockMinutes'] },
  { id: 'alert', fields: ['alertThreshold'] },
]

/**
 * Règles de remise : limite d'essais des codes de remise. La durée de garde au relais et le nombre de tentatives de
 * livraison se règlent déjà dans les seuils de livraison (onglet voisin).
 */
export default function HandoverRules({ onOpenThresholds }: { onOpenThresholds: () => void }) {
  const t = useTranslations('admin.handover')
  return (
    <RuleSetEditor
      path="/api/v1/admin/handover-code-rules"
      namespace="admin.handover"
      fields={HANDOVER_RULE_FIELDS}
      groups={GROUPS}
      cross={handoverRulesCross}
      journalAction="PLATFORM_HANDOVER_RULES_CHANGED"
      effectSeconds={20}
      before={
        <Notice tone="info" title={t('elsewhereTitle')} action={<button type="button" onClick={onOpenThresholds} className="text-[13px] font-medium text-adm-ink underline underline-offset-4">{t('elsewhereGo')}</button>}>
          {t('elsewhere')}
        </Notice>
      }
    />
  )
}
