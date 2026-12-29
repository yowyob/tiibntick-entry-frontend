import { NextRequest, NextResponse } from 'next/server'
import { AdminConfigError, requireAdminConfig } from '@/lib/admin/server/config'
import { verifyPlatformAdmin } from '@/lib/admin/server/gateway'
import { clearSupportPass, jwtClaims, writeSession, writeSupportPass, type AdminSession } from '@/lib/admin/server/session'
import { refusalFields } from '@/lib/admin/refusal'
import { decodePending, PENDING_COOKIE, ssoConfig } from '@/lib/admin/server/sso/config'
import { kernelLogout, kernelProfile } from '@/lib/admin/server/sso/kernel'
import { handleCallback, SsoError, type SsoTokens } from '@/lib/admin/server/sso/yowauth-sso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Retour de Yowyob One ID (l'adresse YOWAUTH_REDIRECT_URI, déclarée au Kernel). Tout se passe côté serveur :
 * échange du code, contrôle du registre des administrateurs, pose du cookie chiffré. Aucun jeton n'atteint le navigateur.
 */
export async function GET(req: NextRequest) {
  const config = ssoConfig()
  const pending = decodePending(req.cookies.get(PENDING_COOKIE)?.value)
  const locale = pending?.locale ?? 'fr'

  // Toujours revenir sur l'origine déclarée : derrière un proxy, req.url porte l'adresse interne du conteneur.
  const go = (path: string) => {
    const res = config
      ? NextResponse.redirect(new URL(path, new URL(config.redirectUri).origin), 303)
      : new NextResponse(null, { status: 303, headers: { Location: path } })
    res.cookies.set(PENDING_COOKIE, '', { path: '/auth/callback', maxAge: 0 })
    res.headers.set('Cache-Control', 'no-store')
    return res
  }
  const failed = (code: string) => go(`/${locale}/admin/login?error=${encodeURIComponent(code)}`)

  if (!config) return failed('sso_unavailable')
  try {
    requireAdminConfig()
    // Le portail peut revenir avec une erreur (RFC 6749 §4.1.2.1) au lieu d'un code.
    if (req.nextUrl.searchParams.get('error')) return failed('access_denied')

    const tokens = await handleCallback(config, req.nextUrl.searchParams, pending)
    const verdict = await verifyPlatformAdmin(tokens.accessToken)
    if (typeof verdict === 'object') {
      // Compte suspendu ou banni : aucune session, mais un laissez-passer de quelques minutes pour écrire au support.
      const res = failed(verdict.refused.code)
      writeSupportPass(res, { accessToken: tokens.accessToken, refusal: refusalFields(verdict.refused) })
      return res
    }
    if (verdict !== 'admin') {
      // Rien n'est gardé : la session ouverte au Kernel est révoquée.
      await kernelLogout(config, tokens.accessToken, tokens.refreshToken ?? undefined)
      const res = failed(verdict === 'forbidden' ? 'NOT_PLATFORM_ADMIN' : 'CORE_UNAVAILABLE')
      clearSupportPass(res) // le laissez-passer d'une autre personne, resté sur ce navigateur, ne survit pas à cette connexion
      return res
    }

    const res = go(`/${locale}/admin`)
    writeSession(res, await toSession(tokens))
    clearSupportPass(res)
    return res
  } catch (err) {
    if (err instanceof SsoError) return failed(err.code)
    if (err instanceof AdminConfigError) return failed('ADMIN_NOT_CONFIGURED')
    console.error('[sso] retour de connexion en échec', err instanceof Error ? err.message : err)
    return failed('sso_failed')
  }

  async function toSession(tokens: SsoTokens): Promise<AdminSession> {
    const claims = jwtClaims(tokens.accessToken)
    // Le profil ne sert qu'à l'affichage : sans réponse, la session s'ouvre avec ce que porte le jeton.
    const me = await kernelProfile(config!, tokens.accessToken, tokens.tenantId)
    const profile = (me.ok && me.data) || {}
    const email = String(profile.email ?? claims.email ?? '')
    const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ')
    return {
      via: 'sso',
      organizationId: tokens.organizationId ?? undefined,
      agencyId: tokens.agencyId ?? undefined,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken ?? undefined,
      accessExp: typeof claims.exp === 'number' ? claims.exp * 1000 : Date.now() + (tokens.expiresIn || 900) * 1000,
      refreshExp: tokens.refreshExpiresIn ? Date.now() + tokens.refreshExpiresIn * 1000 : undefined,
      loginAt: Date.now(),
      lastActive: Date.now(),
      user: {
        id: tokens.userId || String(claims.sub ?? ''),
        name: fullName || String(profile.username ?? profile.fullName ?? email),
        email,
        tenantId: tokens.tenantId || (claims.tid ? String(claims.tid) : undefined),
      },
    }
  }
}
