'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import AgencyScope, { type AgencyCtx } from '../agency/AgencyScope'
import AgencyMoney from '../agency/AgencyMoney'
import Fleet from '../agency/Fleet'
import Missions from '../agency/Missions'
import Network from '../agency/Network'
import Oversight from '../agency/Oversight'
import Workforce from '../agency/Workforce'
import { PageHeader } from '../ui/Layout'

type Page = 'missions' | 'network' | 'workforce' | 'fleet' | 'money' | 'oversight'

/** Une page d'Agency : titre, choix de l'agence, puis le contenu qui travaille dans cette agence. */
function AgencyPage({ page, render }: { page: Page; render: (ctx: AgencyCtx) => ReactNode }) {
  const t = useTranslations('admin.agencyOps.pages')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t(`${page}.title`)} description={t(`${page}.description`)} />
      <AgencyScope>{render}</AgencyScope>
    </>
  )
}

export const AgencyMissions = () => <AgencyPage page="missions" render={(ctx) => <Missions ctx={ctx} />} />
export const AgencyNetwork = () => <AgencyPage page="network" render={(ctx) => <Network ctx={ctx} />} />
export const AgencyWorkforce = () => <AgencyPage page="workforce" render={(ctx) => <Workforce ctx={ctx} />} />
export const AgencyFleet = () => <AgencyPage page="fleet" render={(ctx) => <Fleet ctx={ctx} />} />
export const AgencyFinance = () => <AgencyPage page="money" render={(ctx) => <AgencyMoney ctx={ctx} />} />
export const AgencyOversight = () => <AgencyPage page="oversight" render={(ctx) => <Oversight ctx={ctx} />} />
