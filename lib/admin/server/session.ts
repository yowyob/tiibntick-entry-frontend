import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'
import { requireAdminConfig } from './config'

/**
 * Session de l'administrateur : jetons du Core, chiffrés (AES-256-GCM) dans un cookie httpOnly.
 * Le navigateur ne lit jamais les jetons ; seules les routes /api/admin/* du serveur les déchiffrent.
 * Le cookie est découpé en morceaux : un jeton d'accès + un jeton de rafraîchissement dépassent 4 Ko.
 */

export type AdminUser = {
  id: string
  name: string
  email: string
  tenantId?: string
}

export type AdminSession = {
  /** Ouverte par Yowyob One ID : rafraîchie et révoquée directement au Kernel, avec le client de ce front. */
  via?: 'sso'
  /** Organisation et agence choisies sur Yowyob (agence absente : toute l'organisation). */
  organizationId?: string
  agencyId?: string
  accessToken: string
  refreshToken?: string
  /** Expiration du jeton d'accès (ms depuis 1970). */
  accessExp: number
  /** Fin de la session de rafraîchissement (ms depuis 1970), si le Core la donne. */
  refreshExp?: number
  /** Début de la session (ms depuis 1970). */
  loginAt?: number
  /** Dernière activité réelle de la personne (ms) : posée à la connexion puis par /api/admin/auth/session/touch. */
  lastActive?: number
  user: AdminUser
}

const COOKIE = 'tnt_adm'
const CHUNK = 3400

function key(): Buffer {
  return createHash('sha256').update(requireAdminConfig().sessionSecret).digest()
}

function seal(value: unknown): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

function unseal<T>(token: string): T | null {
  try {
    const raw = Buffer.from(token, 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    const body = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()])
    return JSON.parse(body.toString('utf8')) as T
  } catch {
    return null
  }
}

/** Décode les revendications d'un JWT, sans vérifier la signature (le Core la vérifie à chaque appel). */
export function jwtClaims(token: string): Record<string, unknown> {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'))
  } catch {
    return {}
  }
}

/**
 * Garde côté serveur : une session restée sans activité au-delà du délai de déconnexion (plus une minute de tolérance
 * pour la latence du réseau) est refusée, même si l'onglet est fermé ou le poste en veille et que le minuteur du navigateur n'a pas tourné.
 */
export function isIdle(session: AdminSession): boolean {
  const last = session.lastActive ?? session.loginAt
  if (!last) return false
  return Date.now() - last > (requireAdminConfig().idleLogoutSeconds + 60) * 1000
}

/** Un cookie de session est présent, valide ou non (session expirée ou close par inactivité). */
export async function hasSessionCookie(): Promise<boolean> {
  return (await cookies()).has(`${COOKIE}.0`)
}

/** Lit la session depuis les cookies de la requête en cours (route handler ou composant serveur). */
export async function readSession(): Promise<AdminSession | null> {
  const jar = await cookies()
  const parts: string[] = []
  for (let i = 0; i < 12; i++) {
    const c = jar.get(`${COOKIE}.${i}`)
    if (!c) break
    parts.push(c.value)
  }
  if (parts.length === 0) return null
  const session = unseal<AdminSession>(parts.join(''))
  if (!session?.accessToken || !session.user) return null
  if (session.refreshExp && session.refreshExp < Date.now()) return null
  if (isIdle(session)) return null
  return session
}

/** Pose la session sur la réponse (cookies httpOnly, sameSite lax). */
export function writeSession(res: NextResponse, session: AdminSession): void {
  const cfg = requireAdminConfig()
  const sealed = seal(session)
  const chunks = sealed.match(new RegExp(`.{1,${CHUNK}}`, 'g')) ?? []
  const base = { httpOnly: true, sameSite: 'lax' as const, secure: cfg.cookieSecure, path: '/', maxAge: cfg.sessionMaxAge }
  chunks.forEach((value, i) => res.cookies.set(`${COOKIE}.${i}`, value, base))
  // Efface les morceaux d'une session précédente plus longue.
  for (let i = chunks.length; i < 12; i++) res.cookies.set(`${COOKIE}.${i}`, '', { ...base, maxAge: 0 })
}

export function clearSession(res: NextResponse): void {
  const cfg = requireAdminConfig()
  for (let i = 0; i < 12; i++) {
    res.cookies.set(`${COOKIE}.${i}`, '', { httpOnly: true, sameSite: 'lax', secure: cfg.cookieSecure, path: '/', maxAge: 0 })
  }
}

/**
 * Laissez-passer « support » : quand le Core refuse la connexion d'un compte suspendu ou banni, la personne n'obtient aucune
 * session, mais peut encore écrire à l'équipe (la seule action que le Core laisse ouverte). Le jeton d'accès de cette
 * connexion — et lui seul, sans jeton de rafraîchissement — est gardé quelques minutes, chiffré, dans un cookie qui ne
 * part que vers /api/admin/** ; seule la route du message au support le lit.
 */
export type SupportPass = {
  accessToken: string
  refusal: { code: string; reason?: string; until?: string | null }
}

const SUPPORT_COOKIE = 'tnt_adm_support'
const SUPPORT_PATH = '/api/admin'
const SUPPORT_MAX_SECONDS = 15 * 60

export function writeSupportPass(res: NextResponse, pass: SupportPass): void {
  const cfg = requireAdminConfig()
  const exp = jwtClaims(pass.accessToken).exp
  const left = typeof exp === 'number' ? Math.floor(exp - Date.now() / 1000) : SUPPORT_MAX_SECONDS
  const maxAge = Math.max(60, Math.min(SUPPORT_MAX_SECONDS, left))
  const sealed = seal({ ...pass, until: Date.now() + maxAge * 1000 })
  const chunks = sealed.match(new RegExp(`.{1,${CHUNK}}`, 'g')) ?? []
  const base = { httpOnly: true, sameSite: 'lax' as const, secure: cfg.cookieSecure, path: SUPPORT_PATH, maxAge }
  chunks.forEach((value, i) => res.cookies.set(`${SUPPORT_COOKIE}.${i}`, value, base))
  for (let i = chunks.length; i < 4; i++) res.cookies.set(`${SUPPORT_COOKIE}.${i}`, '', { ...base, maxAge: 0 })
}

export async function readSupportPass(): Promise<SupportPass | null> {
  const jar = await cookies()
  const parts: string[] = []
  for (let i = 0; i < 4; i++) {
    const c = jar.get(`${SUPPORT_COOKIE}.${i}`)
    if (!c) break
    parts.push(c.value)
  }
  if (parts.length === 0) return null
  const pass = unseal<SupportPass & { until?: number }>(parts.join(''))
  if (!pass?.accessToken || !pass.refusal?.code) return null
  if (typeof pass.until === 'number' && pass.until < Date.now()) return null
  return { accessToken: pass.accessToken, refusal: pass.refusal }
}

export function clearSupportPass(res: NextResponse): void {
  const cfg = requireAdminConfig()
  for (let i = 0; i < 4; i++) {
    res.cookies.set(`${SUPPORT_COOKIE}.${i}`, '', { httpOnly: true, sameSite: 'lax', secure: cfg.cookieSecure, path: SUPPORT_PATH, maxAge: 0 })
  }
}
