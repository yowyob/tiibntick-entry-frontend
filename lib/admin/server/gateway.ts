import { requireAdminConfig } from './config'
import { jwtClaims, type AdminSession } from './session'
import { readRefusalBody, type AccountRefusal } from '../refusal'
import { ssoConfig } from './sso/config'
import { kernelRefresh } from './sso/kernel'

/** Appels du serveur vers le Core : passerelle d'authentification (client de plateforme) et API métier (jeton). */

export type CoreResult = {
  ok: boolean
  status: number
  data: any
  message?: string
  code?: string
}

/** Le Core répond tantôt en enveloppe {success, data, error:{code,message}}, tantôt en objet brut. */
export function parseCoreBody(text: string, status: number): CoreResult {
  let raw: any = null
  try {
    raw = text ? JSON.parse(text) : null
  } catch {
    raw = { message: text }
  }
  const okStatus = status >= 200 && status < 300
  const errObj = raw?.error && typeof raw.error === 'object' ? raw.error : null
  const message =
    (typeof raw?.message === 'string' && raw.message) ||
    (typeof errObj?.message === 'string' && errObj.message) ||
    (typeof raw?.error === 'string' && raw.error) ||
    undefined
  return {
    ok: okStatus && raw?.success !== false,
    status,
    data: raw && typeof raw === 'object' && 'data' in raw && raw.data !== undefined ? raw.data : raw,
    message: message || undefined,
    code: (typeof raw?.errorCode === 'string' && raw.errorCode) || (typeof errObj?.code === 'string' && errObj.code) || undefined,
  }
}

/** POST /api/v1/auth/... avec les en-têtes du client « Administrator ». */
export async function gatewayPost(path: string, body: unknown, bearer?: string): Promise<CoreResult> {
  const cfg = requireAdminConfig()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Client-Id': cfg.clientId,
    'X-Api-Key': cfg.apiKey,
  }
  if (bearer) headers.Authorization = `Bearer ${bearer}`
  try {
    const res = await fetch(`${cfg.coreUrl}/api/v1/auth${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body ?? {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    return parseCoreBody(await res.text(), res.status)
  } catch (err) {
    return { ok: false, status: 502, data: null, code: 'CORE_UNREACHABLE', message: err instanceof Error ? err.message : 'Core injoignable' }
  }
}

/** Transforme la réponse de select-context / mfa/confirm en session, ou en défi MFA. */
export function sessionFromLogin(
  data: any,
): { mfa: { mfaToken: string; channel?: string; expiresInSeconds?: number; codePreview?: string | null } } | { session: AdminSession } | null {
  if (data?.nextStep === 'CONFIRM_MFA' && data?.mfaToken) {
    return { mfa: { mfaToken: String(data.mfaToken), channel: data.channel, expiresInSeconds: data.expiresInSeconds, codePreview: data.codePreview ?? null } }
  }
  const s = data?.session ?? data ?? {}
  const accessToken = String(s.accessToken || s.token || '')
  if (!accessToken) return null
  const claims = jwtClaims(accessToken)
  const exp = typeof claims.exp === 'number' ? claims.exp * 1000 : Date.now() + (Number(s.expiresInSeconds) || 900) * 1000
  const email = String(s.email || s.username || '')
  return {
    session: {
      accessToken,
      refreshToken: s.refreshToken ? String(s.refreshToken) : undefined,
      loginAt: Date.now(),
      lastActive: Date.now(),
      accessExp: exp,
      refreshExp: s.refreshExpiresAt ? Date.parse(String(s.refreshExpiresAt)) || undefined : undefined,
      user: {
        id: String(s.id || s.userId || claims.sub || ''),
        name: String(s.username || email || ''),
        email,
        tenantId: claims.tid ? String(claims.tid) : s.tenantId ? String(s.tenantId) : undefined,
      },
    },
  }
}

/** Rafraîchit la session (le Core fait tourner le jeton de rafraîchissement). Renvoie null si la session est perdue. */
export async function refreshSession(session: AdminSession): Promise<AdminSession | null> {
  if (!session.refreshToken) return null
  // Un jeton obtenu par SSO appartient à l'application cliente de ce front : lui seul peut le faire tourner.
  const sso = session.via === 'sso' ? ssoConfig() : null
  if (session.via === 'sso' && !sso) return null
  const r = sso ? await kernelRefresh(sso, session.refreshToken) : await gatewayPost('/refresh', { refreshToken: session.refreshToken })
  if (!r.ok) return null
  const accessToken = String(r.data?.accessToken || r.data?.token || '')
  if (!accessToken) return null
  const claims = jwtClaims(accessToken)
  return {
    ...session,
    accessToken,
    refreshToken: r.data?.refreshToken ? String(r.data.refreshToken) : session.refreshToken,
    accessExp: typeof claims.exp === 'number' ? claims.exp * 1000 : Date.now() + (Number(r.data?.accessExpiresInSeconds ?? r.data?.expiresInSeconds) || 900) * 1000,
    refreshExp: r.data?.refreshExpiresAt ? Date.parse(String(r.data.refreshExpiresAt)) || session.refreshExp : session.refreshExp,
  }
}

/** Verdict du contrôle d'accès à la console. `refused` : le Core refuse la personne elle-même (compte suspendu ou banni). */
export type AdminVerdict = 'admin' | 'forbidden' | 'unavailable' | { refused: AccountRefusal }

/**
 * Un compte est administrateur de la plateforme s'il figure au registre TNT_ADMIN : la route du registre répond 200
 * pour lui et 403 pour tout autre (le jeton ne porte pas ce rôle, le Core le calcule depuis le registre).
 * Un compte suspendu ou banni reçoit aussi un 403, mais avec un code de compte (D-257) : ce n'est pas « pas administrateur ».
 */
export async function verifyPlatformAdmin(accessToken: string): Promise<AdminVerdict> {
  const cfg = requireAdminConfig()
  try {
    const res = await fetch(`${cfg.coreUrl}/api/v1/admin/platform-admins`, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    if (res.ok) return 'admin'
    if (res.status === 403) {
      const body = await res.json().catch(() => undefined)
      const refusal = readRefusalBody(403, body)
      if (refusal?.kind === 'ACCOUNT' && refusal.status !== 'RESTRICTED') return { refused: refusal }
      return 'forbidden'
    }
    if (res.status === 401) return 'forbidden'
    return 'unavailable'
  } catch {
    return 'unavailable'
  }
}
