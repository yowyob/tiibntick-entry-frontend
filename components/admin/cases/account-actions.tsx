'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { post } from '@/lib/admin/client/api'
import Button from '../ui/Button'
import { Modal } from '../ui/Dialog'
import { SecretReveal } from '../ui/Misc'
import type { ActionDef } from './types'

/**
 * Les deux décisions sur un compte (exemption de double vérification, mot de passe provisoire), disponibles sur la fiche
 * de n'importe quelle personne dont la ligne porte l'identifiant de compte : plus besoin de le chercher ni de le saisir.
 */
export function useAccountActions<T>(userIdOf: (row: T) => string | undefined): { actions: ActionDef<T>[]; dialog: ReactNode } {
  const t = useTranslations('admin.compliance')
  const [temp, setTemp] = useState<string>()
  const has = (r: T) => !!userIdOf(r)
  const actions: ActionDef<T>[] = [
    {
      id: 'mfa-grant', label: t('mfa.grant'), show: has, title: t('mfa.title'), text: t('mfa.text'), confirmLabel: t('mfa.grant'), reason: 'required', success: t('mfa.done'),
      run: (r, reason) => post(`/api/v1/auth/users/${userIdOf(r)}/mfa-exemption`, { exempt: true, reason }),
    },
    {
      id: 'mfa-lift', label: t('mfa.lift'), show: has, title: t('mfa.title'), text: t('mfa.text'), confirmLabel: t('mfa.lift'), reason: 'required', success: t('mfa.done'),
      run: (r, reason) => post(`/api/v1/auth/users/${userIdOf(r)}/mfa-exemption`, { exempt: false, reason }),
    },
    {
      id: 'reset-password', label: t('reset.confirm'), tone: 'danger', show: has, title: t('reset.title'), text: t('reset.text'), confirmLabel: t('reset.confirm'), reason: 'none', success: t('reset.done'),
      run: (r) => post(`/api/v1/auth/users/${userIdOf(r)}/reset-password`),
      onResult: (res: any) => {
        const d = res?.data ?? res
        if (d?.temporaryPassword) setTemp(String(d.temporaryPassword))
      },
    },
  ]
  const dialog = (
    <TempPasswordDialog value={temp} onClose={() => setTemp(undefined)} />
  )
  return { actions, dialog }
}

export function TempPasswordDialog({ value, onClose }: { value?: string; onClose: () => void }) {
  const t = useTranslations('admin.compliance.reset')
  return (
    <Modal open={!!value} onClose={onClose} title={t('secretTitle')} description={t('secretText')} footer={<Button variant="primary" onClick={onClose}>{t('secretDone')}</Button>}>
      {value && <SecretReveal value={value} />}
    </Modal>
  )
}
