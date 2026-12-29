'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import Button from '@/components/admin/ui/Button'
import { Notice } from '@/components/admin/ui/Layout'
import { isSanctioned } from '@/lib/admin/client/account'
import { useAccount } from './AccountProvider'
import SanctionNotice from './SanctionNotice'
import SupportMessageDialog from './SupportMessageDialog'

/** Dit à l'administrateur pourquoi il ne peut pas agir : compte restreint, suspendu ou banni (motif, fin), avec la boîte au support. */
export default function AccountNotice() {
  const t = useTranslations('admin.account')
  const { account, refusal, dismissRefusal } = useAccount()
  const [supportOpen, setSupportOpen] = useState(false)

  if (isSanctioned(account) && account && account.status !== 'ACTIVE') {
    return (
      <>
        <div className="mb-6">
          <SanctionNotice
            status={account.status}
            reason={account.statusReason}
            until={account.statusUntil}
            action={<Button size="sm" onClick={() => setSupportOpen(true)}>{t('support.open')}</Button>}
          />
        </div>
        <SupportMessageDialog open={supportOpen} onClose={() => setSupportOpen(false)} />
      </>
    )
  }

  if (refusal?.kind === 'IDENTITY') {
    // Le Core donne le périmètre (`scope`) quand il le sait ; sinon, ou pour un périmètre inconnu, le texte général.
    const scope = refusal.scope === 'DELIVERY' ? 'delivery' : refusal.scope === 'WITHDRAWAL' ? 'withdrawal' : refusal.scope === 'RELAY_OPS' ? 'relayOps' : null
    return (
      <div className="mb-6">
        <Notice tone="warn" title={t('refused.identity')} action={<Button size="sm" variant="ghost" onClick={dismissRefusal}>{t('banner.dismiss')}</Button>}>
          {scope ? t(`banner.identityScope.${scope}`) : t('banner.identityHelp')}
        </Notice>
      </div>
    )
  }
  return null
}
