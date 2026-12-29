'use client'

import { useLocale, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { Notice } from '@/components/admin/ui/Layout'
import type { AccountStanding } from '@/lib/admin/refusal'

/** Le texte d'une sanction (titre, motif, aide) : même rendu dans la console et sur l'écran de connexion. */
export default function SanctionNotice({ status, reason, until, action }: { status: AccountStanding; reason?: string | null; until?: string | null; action?: ReactNode }) {
  const t = useTranslations('admin.account')
  const locale = useLocale()
  const blocked = status !== 'RESTRICTED'
  const when = until ? new Date(until).toLocaleString(locale === 'en' ? 'en-GB' : 'fr-FR') : ''
  const title =
    status === 'BANNED' ? t('banner.banned')
    : status === 'SUSPENDED' ? (when ? t('banner.suspendedUntil', { until: when }) : t('banner.suspended'))
    : t('banner.restricted')
  return (
    <Notice tone={blocked ? 'bad' : 'warn'} title={title} action={action}>
      {reason && <p>{t('banner.reason', { reason })}</p>}
      <p>{blocked ? t('banner.blockedHelp') : t('banner.restrictedHelp')}</p>
    </Notice>
  )
}
