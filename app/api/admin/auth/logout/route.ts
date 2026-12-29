import { NextRequest, NextResponse } from 'next/server'
import { gatewayPost } from '@/lib/admin/server/gateway'
import { clearSession, clearSupportPass, readSession } from '@/lib/admin/server/session'
import { ssoConfig } from '@/lib/admin/server/sso/config'
import { kernelLogout } from '@/lib/admin/server/sso/kernel'
import { logoutUrl } from '@/lib/admin/server/sso/yowauth-sso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Révoque la session côté Kernel (au mieux) puis efface le cookie : la sortie locale n'échoue jamais.
 * Avec le SSO, la réponse donne aussi l'adresse du portail où fermer sa session, sans quoi le clic suivant sur
 * « Connexion » reconnecterait la personne en silence.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const sso = ssoConfig()
  let revoked = false
  try {
    const session = await readSession()
    if (session) {
      const r = session.via === 'sso' && sso
        ? await kernelLogout(sso, session.accessToken, session.refreshToken)
        : await gatewayPost('/logout', session.refreshToken ? { refreshToken: session.refreshToken } : {}, session.accessToken)
      revoked = r.ok
    }
  } catch {
    /* la déconnexion locale prime */
  }
  let redirect: string | undefined
  if (sso) {
    // Le portail est fermé même si la session locale a déjà expiré : elle a pu être ouverte par lui.
    const locale = body?.locale === 'en' ? 'en' : 'fr'
    const back = new URL(`/${locale}/admin/login`, new URL(sso.redirectUri).origin)
    if (body?.reason === 'idle') back.searchParams.set('reason', 'idle')
    redirect = logoutUrl(sso, back.toString())
  }
  const res = NextResponse.json({ revoked, redirect })
  clearSession(res)
  clearSupportPass(res)
  return res
}
