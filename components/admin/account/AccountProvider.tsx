'use client'

import { useLocale, useTranslations } from 'next-intl'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  accountFromRefusal, canWrite as canWriteFor, REFUSAL_EVENT, setRefusalTranslator, toMyAccount,
  type MyAccount, type Refusal,
} from '@/lib/admin/client/account'
import { ApiError, get } from '@/lib/admin/client/api'

/**
 * Statut de la personne connectée : sanction (restreint, suspendu, banni). Lu à l'ouverture de la console et relu quand le
 * Core refuse une requête pour ce motif. Quand la lecture est elle-même refusée (compte suspendu ou banni), le refus
 * donne le statut, avec le motif et la fin.
 */
type Ctx = {
  account: MyAccount | null
  refusal: Refusal | null
  /** Faux pour un compte restreint, suspendu ou banni : le Core refuserait les écritures. */
  canWrite: boolean
  dismissRefusal: () => void
  refresh: () => Promise<void>
}

const AccountContext = createContext<Ctx>({ account: null, refusal: null, canWrite: true, dismissRefusal: () => {}, refresh: async () => {} })
export { AccountContext }

export function AccountProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('admin.account')
  const locale = useLocale()
  const [account, setAccount] = useState<MyAccount | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)

  // Les messages d'erreur du client d'API (hors composants) disent les refus dans la langue de la page.
  useEffect(() => {
    setRefusalTranslator((r) => (r.kind === 'IDENTITY' ? t('refused.identity') : t(`refused.${r.status.toLowerCase()}`)))
    return () => setRefusalTranslator(null)
  }, [t, locale])

  const refresh = useCallback(async () => {
    try {
      setAccount(toMyAccount(await get('api/v1/users/me')))
    } catch (err) {
      // Suspendu ou banni : le refus (déjà annoncé par le client d'API) porte le statut. Toute autre panne : pas de bandeau inventé.
      if (err instanceof ApiError && err.refusal?.kind === 'ACCOUNT') setAccount(accountFromRefusal(err.refusal))
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const onRefusal = (e: Event) => {
      const r = (e as CustomEvent<Refusal>).detail
      setRefusal(r)
      if (r.kind === 'ACCOUNT') setAccount((prev) => (prev && prev.status === r.status && !prev.fromRefusal ? prev : accountFromRefusal(r)))
    }
    window.addEventListener(REFUSAL_EVENT, onRefusal)
    return () => window.removeEventListener(REFUSAL_EVENT, onRefusal)
  }, [])

  const value = useMemo(
    () => ({ account, refusal, canWrite: canWriteFor(account), dismissRefusal: () => setRefusal(null), refresh }),
    [account, refusal, refresh],
  )
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export const useAccount = () => useContext(AccountContext)
