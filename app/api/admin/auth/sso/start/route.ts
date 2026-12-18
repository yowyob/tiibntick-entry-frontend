import { NextRequest, NextResponse } from 'next/server'
import { getAdminConfig } from '@/lib/admin/server/config'
import { encodePending, PENDING_COOKIE, ssoConfig } from '@/lib/admin/server/sso/config'
import { startLogin } from '@/lib/admin/server/sso/yowauth-sso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Départ vers Yowyob One ID.
 *   ?prompt=login            redemande le mot de passe même si le portail a encore une session
 *   ?prompt=select_account   montre le choix de l'organisation et de l'agence
 *   ?organization_id=&agency_id=   organisation et agence visées (le lanceur d'une autre application) ; ce ne sont
 *                                  que des souhaits : le Kernel décide.
 */
export function GET(req: NextRequest) {
  const config = ssoConfig()
  const locale = req.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'fr'
  if (!config) {
    // Redirection relative : derrière un proxy, l'URL de la requête peut porter l'adresse interne.
    return new NextResponse(null, { status: 302, headers: { Location: `/${locale}/admin/login` } })
  }
  const q = req.nextUrl.searchParams
  const asked = q.get('prompt')
  const prompt = asked === 'login' || asked === 'select_account' ? asked : undefined
  const { url, pending } = startLogin(config, { prompt, organizationId: uuid(q.get('organization_id')), agencyId: uuid(q.get('agency_id')) })
  const res = NextResponse.redirect(url)
  res.cookies.set(PENDING_COOKIE, encodePending({ ...pending, locale }), {
    httpOnly: true,
    secure: getAdminConfig().cookieSecure,
    // « lax » est nécessaire : le retour depuis le portail est une navigation venant d'un autre site.
    sameSite: 'lax',
    path: '/auth/callback',
    maxAge: 600,
  })
  res.headers.set('Cache-Control', 'no-store')
  return res
}

function uuid(value: string | null): string | undefined {
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : undefined
}
