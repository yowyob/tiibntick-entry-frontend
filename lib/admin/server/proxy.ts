import { NextRequest, NextResponse } from 'next/server'
import { requireAdminConfig, AdminConfigError } from './config'
import { refreshSession } from './gateway'
import { clearSession, readSession, writeSession, type AdminSession } from './session'

/**
 * Relais du navigateur vers le Core : le navigateur appelle /api/admin/core/<chemin du Core>, ce relais ajoute le jeton
 * de la session (cookie httpOnly) et renvoie la réponse telle quelle. Il remplace aussi le jeton expiré.
 *
 * Le Core en ligne répond 403 (corps vide) à toute requête portant un en-tête `Origin` qu'il n'autorise pas : le relais
 * est un appel de serveur à serveur, il ne transmet donc jamais Origin, Referer ni les en-têtes Sec-Fetch du navigateur.
 */

const FORWARD = new Set(['content-type', 'accept', 'accept-language'])

/** Défense contre les requêtes inter-sites : une écriture doit venir de la même origine que cette application. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function proxyToCore(req: NextRequest, segments: string[]): Promise<NextResponse> {
  let cfg
  try {
    cfg = requireAdminConfig()
  } catch (err) {
    if (err instanceof AdminConfigError) return json({ code: 'ADMIN_NOT_CONFIGURED', message: err.message }, 503)
    throw err
  }

  const method = req.method.toUpperCase()
  const mutating = method !== 'GET' && method !== 'HEAD'
  if (mutating && !sameOrigin(req)) return json({ code: 'CROSS_SITE', message: 'Origine refusée.' }, 403)

  const path = segments.join('/')
  if (!path.startsWith('api/') || path.includes('..') || path.includes('//')) {
    return json({ code: 'BAD_PATH', message: 'Chemin refusé.' }, 400)
  }

  let session = await readSession()
  if (!session) return json({ code: 'NO_SESSION', message: 'Session absente ou expirée.' }, 401)

  let refreshed: AdminSession | null = null
  const renew = async (): Promise<boolean> => {
    const next = await refreshSession(session as AdminSession)
    if (!next) return false
    session = next
    refreshed = next
    return true
  }

  // Jeton sur le point d'expirer : on le remplace avant l'appel plutôt que d'essuyer un 401.
  if (session.accessExp - Date.now() < 45_000 && !(await renew())) {
    const res = json({ code: 'SESSION_EXPIRED', message: 'Session expirée.' }, 401)
    clearSession(res)
    return res
  }

  const target = new URL(`${cfg.coreUrl}/${path}`)
  req.nextUrl.searchParams.forEach((value, key) => target.searchParams.append(key, value))
  const body = mutating ? await req.arrayBuffer() : undefined

  const send = async (token: string): Promise<Response> => {
    const headers = new Headers()
    req.headers.forEach((value, key) => {
      if (FORWARD.has(key.toLowerCase())) headers.set(key, value)
    })
    headers.set('Authorization', `Bearer ${token}`)
    headers.set('X-Request-Id', crypto.randomUUID())
    // La passerelle d'authentification (/api/v1/auth/**) exige en plus l'identité du client de plateforme.
    if (path.startsWith('api/v1/auth/')) {
      headers.set('X-Client-Id', cfg.clientId)
      headers.set('X-Api-Key', cfg.apiKey)
    }
    // Le registre d'agences lit l'identité de l'appelant dans ces en-têtes ; ils viennent de la session, jamais du navigateur.
    if (path.includes('/agency-registry/')) {
      const who = (session as AdminSession).user
      headers.set('X-User-Id', who.id)
      if (who.tenantId) headers.set('X-Tenant-Id', who.tenantId)
    }
    // Les routes /api/v1/platform/** (place de marché) passent par la chaîne « client de plateforme ».
    if (path.startsWith('api/v1/platform/')) {
      headers.set('X-Client-Id', cfg.clientId)
      headers.set('X-Api-Key', cfg.apiKey)
    }
    return fetch(target, {
      method,
      headers,
      body: mutating && body && body.byteLength > 0 ? body : undefined,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    })
  }

  let upstream: Response
  try {
    try {
      upstream = await send(session.accessToken)
    } catch (err) {
      // Une lecture peut être rejouée une fois quand la connexion échoue net (redémarrage du Core) ; jamais une écriture.
      if (mutating) throw err
      await new Promise((r) => setTimeout(r, 400))
      upstream = await send(session.accessToken)
    }
    if (upstream.status === 401 && !refreshed && (await renew())) {
      upstream = await send((session as AdminSession).accessToken)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Core injoignable'
    return json({ code: 'CORE_UNREACHABLE', message: `Core injoignable (${message}).` }, 502)
  }

  if (upstream.status === 401) {
    const res = json({ code: 'SESSION_EXPIRED', message: 'Session expirée.' }, 401)
    clearSession(res)
    return res
  }

  const noBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304
  const res = new NextResponse(noBody ? null : await upstream.arrayBuffer(), { status: upstream.status })
  const type = upstream.headers.get('content-type')
  if (type) res.headers.set('content-type', type)
  const correlation = upstream.headers.get('x-correlation-id')
  if (correlation) res.headers.set('x-correlation-id', correlation)
  const total = upstream.headers.get('x-total-count')
  if (total) res.headers.set('x-total-count', total)
  res.headers.set('Cache-Control', 'no-store')
  if (refreshed) writeSession(res, refreshed)
  return res
}
