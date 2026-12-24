import { getSiteConfig } from '@/lib/site-config'
import type { AdminSession } from './session'
import { ssoConfig } from './sso/config'

/**
 * Les applications proposées par le lanceur. `sso` : l'application expose /api/auth/sso/start et accepte
 * l'organisation visée ; les autres gardent un lien vers leur accueil. `devTwin` : elle a une jumelle de
 * développement (stockman → stockman-dev).
 */
export type AppLink = { id: string; name: string; group: 'tiibntick' | 'yowyob'; href: string }

type App = { id: string; name: string; group: AppLink['group']; url: string; sso?: boolean; devTwin?: boolean }

function catalogue(portalUrl: string | undefined): App[] {
  const { platformUrls: platforms } = getSiteConfig()
  return [
    { id: 'go', name: 'TiiBnTick Go', group: 'tiibntick', url: platforms.go.landing, sso: true },
    { id: 'agency', name: 'TiiBnTick Agency', group: 'tiibntick', url: platforms.agency.landing },
    { id: 'point', name: 'TiiBnTick Point', group: 'tiibntick', url: platforms.point.landing, sso: true },
    { id: 'market', name: 'TiiBnTick Market', group: 'tiibntick', url: platforms.market.landing, sso: true },
    { id: 'link', name: 'TiiBnTick Link', group: 'tiibntick', url: platforms.link.landing, sso: true },
    { id: 'stockman', name: 'Stockman', group: 'yowyob', url: 'https://stockman.yowyob.com', sso: true, devTwin: true },
    { id: 'fabric', name: 'Fabric', group: 'yowyob', url: 'https://fabric.yowyob.com', sso: true, devTwin: true },
    { id: 'ksm', name: 'KSM', group: 'yowyob', url: 'https://ksm.yowyob.com', sso: true, devTwin: true },
    ...(portalUrl ? [{ id: 'account', name: 'Yowyob One ID', group: 'yowyob' as const, url: portalUrl }] : []),
  ]
}

/**
 * Les adresses des tuiles pour cette session. L'environnement suit le PORTAIL auquel ce front est branché, et non le
 * nom de l'hôte : en production, TiiBnTick parle au Kernel de développement, où les applications en production ne
 * connaissent ni la session ni les organisations.
 */
export function appLinks(session: AdminSession): AppLink[] {
  const portalUrl = ssoConfig()?.portalUrl
  const dev = !!portalUrl && /(^|[.-])dev\./.test(new URL(portalUrl).hostname)
  return catalogue(portalUrl).map(({ id, name, group, url, sso, devTwin }) => {
    const target = new URL(url)
    if (dev && devTwin) target.hostname = target.hostname.replace(/^([^.]+)\./, '$1-dev.')
    if (sso && session.via === 'sso') {
      target.pathname = '/api/auth/sso/start'
      target.search = ''
      if (session.organizationId) target.searchParams.set('organization_id', session.organizationId)
      if (session.agencyId) target.searchParams.set('agency_id', session.agencyId)
    }
    return { id, name, group, href: target.toString() }
  })
}
