import { NextResponse } from 'next/server'
import { AdminConfigError } from './config'
import { gatewayPost, sessionFromLogin, verifyPlatformAdmin, type CoreResult } from './gateway'
import { writeSession } from './session'

/** Étapes communes du parcours de connexion : défi MFA, contrôle du registre des administrateurs, pose du cookie. */

export function fail(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ code, message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function failFrom(r: CoreResult, fallback: string): NextResponse {
  return fail(r.status >= 400 && r.status < 600 ? r.status : 502, r.code ?? 'CORE_ERROR', r.message ?? fallback)
}

export function configFailure(err: unknown): NextResponse | null {
  return err instanceof AdminConfigError ? fail(503, 'ADMIN_NOT_CONFIGURED', err.message) : null
}

export async function finishLogin(data: unknown): Promise<NextResponse> {
  const outcome = sessionFromLogin(data)
  if (!outcome) return fail(502, 'BAD_AUTH_RESPONSE', 'Réponse d’authentification invalide (jeton manquant).')
  if ('mfa' in outcome) {
    return NextResponse.json({ step: 'mfa', ...outcome.mfa }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const verdict = await verifyPlatformAdmin(outcome.session.accessToken)
  if (verdict === 'forbidden') {
    // Ce compte existe mais n'est pas administrateur : on ne garde rien, on révoque la session ouverte.
    await gatewayPost('/logout', outcome.session.refreshToken ? { refreshToken: outcome.session.refreshToken } : {}, outcome.session.accessToken)
    return fail(403, 'NOT_PLATFORM_ADMIN', 'Ce compte n’est pas administrateur de la plateforme.')
  }
  if (verdict === 'unavailable') return fail(503, 'CORE_UNAVAILABLE', 'Le Core ne répond pas, réessayez dans un instant.')
  const res = NextResponse.json({ step: 'done', user: outcome.session.user }, { headers: { 'Cache-Control': 'no-store' } })
  writeSession(res, outcome.session)
  return res
}

export { gatewayPost }
