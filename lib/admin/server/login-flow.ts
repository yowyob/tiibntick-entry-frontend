import { NextResponse } from 'next/server'
import { AdminConfigError } from './config'
import { gatewayPost, sessionFromLogin, verifyPlatformAdmin, type CoreResult } from './gateway'
import { refusalFields } from '../refusal'
import { clearSupportPass, writeSession, writeSupportPass } from './session'

/** Étapes communes du parcours de connexion : défi MFA, contrôle du registre des administrateurs, pose du cookie. */

export function fail(status: number, code: string, message: string, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json({ ...extra, code, message }, { status, headers: { 'Cache-Control': 'no-store' } })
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
    const res = fail(403, 'NOT_PLATFORM_ADMIN', 'Ce compte n’est pas administrateur de la plateforme.')
    clearSupportPass(res) // le laissez-passer d'une autre personne, resté sur ce navigateur, ne survit pas à cette connexion
    return res
  }
  if (typeof verdict === 'object') {
    // Compte suspendu ou banni : pas de session, mais le motif est dit et la personne garde le droit d'écrire au support.
    const { refused } = verdict
    const res = fail(403, refused.code, 'Ce compte ne peut pas se connecter pour le moment.', refusalFields(refused))
    writeSupportPass(res, { accessToken: outcome.session.accessToken, refusal: refusalFields(refused) })
    return res
  }
  if (verdict === 'unavailable') return fail(503, 'CORE_UNAVAILABLE', 'Le Core ne répond pas, réessayez dans un instant.')
  const res = NextResponse.json({ step: 'done', user: outcome.session.user }, { headers: { 'Cache-Control': 'no-store' } })
  writeSession(res, outcome.session)
  clearSupportPass(res)
  return res
}

export { gatewayPost }
