import { beforeEach, describe, expect, it, vi } from 'vitest'

const sso = vi.hoisted(() => ({ portalUrl: 'https://auth-dev.yowyob.com' as string | undefined }))
vi.mock('@/lib/admin/server/sso/config', () => ({ ssoConfig: () => (sso.portalUrl ? { portalUrl: sso.portalUrl } : null) }))
vi.mock('@/lib/site-config', () => ({
  getSiteConfig: () => ({
    platformUrls: {
      go: { landing: 'https://tiigo-dev.yowyob.com/' }, agency: { landing: 'https://tiiagency-dev.yowyob.com/' },
      point: { landing: 'https://tiipoint-dev.yowyob.com/' }, market: { landing: 'https://tiimarket-dev.yowyob.com/' },
      link: { landing: 'https://tiilink-dev.yowyob.com/' },
    },
  }),
}))

import { appLinks } from '@/lib/admin/server/apps'
import type { AdminSession } from '@/lib/admin/server/session'

const session = (over: Partial<AdminSession>) => ({ via: 'sso', organizationId: 'org-1', agencyId: undefined, ...over }) as AdminSession
const byId = (links: ReturnType<typeof appLinks>, id: string) => links.find((l) => l.id === id)!

describe("lanceur d'applications", () => {
  beforeEach(() => { sso.portalUrl = 'https://auth-dev.yowyob.com' })

  it('ouvre Go, Point, Market et Link par la connexion unique, avec l’organisation de la session', () => {
    const links = appLinks(session({}))
    for (const id of ['go', 'point', 'market', 'link']) {
      const url = new URL(byId(links, id).href)
      expect(url.pathname).toBe('/api/auth/sso/start')
      expect(url.searchParams.get('organization_id')).toBe('org-1')
    }
  })

  it("laisse Agency sur son accueil (pas de connexion unique dans son dépôt)", () => {
    expect(new URL(byId(appLinks(session({})), 'agency').href).pathname).toBe('/')
  })

  it("ne passe pas par la connexion unique quand la session n'en vient pas", () => {
    const url = new URL(byId(appLinks(session({ via: 'password' as never })), 'link').href)
    expect(url.pathname).toBe('/')
    expect(url.search).toBe('')
  })

  it('suit le portail : applications Yowyob en -dev seulement quand le portail est de développement', () => {
    expect(new URL(byId(appLinks(session({})), 'stockman').href).hostname).toBe('stockman-dev.yowyob.com')
    sso.portalUrl = 'https://auth.yowyob.com'
    expect(new URL(byId(appLinks(session({})), 'stockman').href).hostname).toBe('stockman.yowyob.com')
  })

  it("ajoute la tuile du compte Yowyob seulement si le portail est configuré", () => {
    expect(appLinks(session({})).some((l) => l.id === 'account')).toBe(true)
    sso.portalUrl = undefined
    expect(appLinks(session({})).some((l) => l.id === 'account')).toBe(false)
  })
})
