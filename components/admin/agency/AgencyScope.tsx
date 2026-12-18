'use client'

import { AsyncBlock, SkeletonLines } from '../ui/States'
import { useTranslations } from 'next-intl'
import { useEffect, useState, type ReactNode } from 'react'
import { allAgencies } from '@/lib/admin/client/every-tenant'
import { useQuery } from '@/lib/admin/client/use-query'
import { useAdminSession } from '@/lib/admin/client/use-admin-session'
import { EmptyState, Notice } from '../ui/Layout'
import { Select } from '../ui/Field'
import { reg, type Row } from './shared'

export type AgencyCtx = {
  /** L'agence choisie. */
  agency: Row
  /** Espace (tenant) auquel elle appartient. */
  tenant: string
  /** Racine des routes d'Agency pour cet espace. */
  where: string
  /** `…/agencies/{id}` */
  base: string
  /** L'administrateur connecté (pour signer les décisions). */
  user: { id: string; name?: string }
}

const KEY = 'adm.agency.selected'

/**
 * Les écrans d'Agency travaillent tous « dans une agence » : on la choisit une fois en haut de la page, le choix est
 * mémorisé d'une page à l'autre.
 */
export default function AgencyScope({ children }: { children: (ctx: AgencyCtx) => ReactNode }) {
  const t = useTranslations('admin.agencyOps.scope')
  const me = useAdminSession()
  const tenant = me?.tenantId
  const q = useQuery(async () => (tenant ? allAgencies(tenant) : []), [tenant])
  const [id, setId] = useState('')
  useEffect(() => {
    setId(window.localStorage.getItem(KEY) ?? '')
  }, [])
  const rows = q.data ?? []
  const agency = rows.find((r) => String(r.id) === id) ?? rows[0]
  const choose = (v: string) => {
    setId(v)
    window.localStorage.setItem(KEY, v)
  }

  if (!me || !tenant) return <SkeletonLines />
  if (!q.data) return <AsyncBlock query={q}>{() => null}</AsyncBlock>
  if (!rows.length) return <EmptyState title={t("noneTitle")}>{t("noneText")}</EmptyState>
  const resolvedTenant = String(agency?.tenantId ?? tenant)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-adm-hair bg-adm-panel px-5 py-4">
        <Select label={t('label')} value={agency ? String(agency.id) : ''} onChange={(e) => choose(e.target.value)} wrapperClassName="min-w-[280px]">
          {!agency && <option value="">{t('choose')}</option>}
          {rows.map((r) => (
            <option key={String(r.id)} value={String(r.id)}>
              {r.name ?? r.agencyCode ?? r.id}
            </option>
          ))}
        </Select>
        <p className="pb-2 text-[12.5px] text-adm-mute">{t('hint')}</p>
      </div>
      {agency ? (
        <div key={String(agency.id)}>
          {children({ agency, tenant: resolvedTenant, where: reg(resolvedTenant), base: `${reg(resolvedTenant)}/agencies/${agency.id}`, user: { id: me.id, name: me.name } })}
        </div>
      ) : (
        <Notice tone="info">{t('pick')}</Notice>
      )}
    </div>
  )
}
