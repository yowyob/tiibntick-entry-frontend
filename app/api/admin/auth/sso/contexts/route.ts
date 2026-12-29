import { NextRequest, NextResponse } from 'next/server'
import { AdminConfigError } from '@/lib/admin/server/config'
import { refreshSession, verifyPlatformAdmin } from '@/lib/admin/server/gateway'
import { sameOrigin } from '@/lib/admin/server/proxy'
import { refusalFields } from '@/lib/admin/refusal'
import { clearSession, jwtClaims, readSession, writeSession, type AdminSession } from '@/lib/admin/server/session'
import { ssoConfig } from '@/lib/admin/server/sso/config'
import { kernelLogout } from '@/lib/admin/server/sso/kernel'
import { listWorkContexts, SsoError, switchWorkContext, type YowAuthSsoConfig } from '@/lib/admin/server/sso/yowauth-sso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Les organisations et agences de la personne (GET), et le passage de l'une à l'autre sans mot de passe (POST).
 * La console est réservée aux administrateurs de la plateforme : la nouvelle session n'est gardée que si elle l'est
 * encore dans le contexte choisi, sinon l'ancienne reste en place.
 */
function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

type Ready = { config: YowAuthSsoConfig; session: AdminSession; refreshed: boolean }

async function ready(): Promise<Ready | NextResponse> {
  const config = ssoConfig()
  let session = await readSession()
  if (!session) return json({ code: 'NO_SESSION' }, 401)
  if (!config || session.via !== 'sso') return json({ code: 'SSO_OFF' }, 404)
  if (session.accessExp - Date.now() >= 45_000) return { config, session, refreshed: false }
  session = await refreshSession(session)
  if (session) return { config, session, refreshed: true }
  const res = json({ code: 'SESSION_EXPIRED' }, 401)
  clearSession(res)
  return res
}

function failure(err: unknown): NextResponse {
  if (err instanceof SsoError) {
    // 401 du Kernel : le jeton n'est plus accepté. On ne le confond pas avec « pas de session » côté navigateur.
    const status = err.status === 403 || err.status === 404 ? err.status : 502
    return json({ code: err.code, message: err.message }, status)
  }
  if (err instanceof AdminConfigError) return json({ code: 'ADMIN_NOT_CONFIGURED', message: err.message }, 503)
  console.error('[sso/contexts]', err instanceof Error ? err.message : err)
  return json({ code: 'KERNEL_UNREACHABLE' }, 502)
}

export async function GET() {
  const r = await ready()
  if (r instanceof NextResponse) return r
  let res: NextResponse
  try {
    res = json({ contexts: await listWorkContexts(r.config, r.session.accessToken) })
  } catch (err) {
    // Kernel antérieur au changement de contexte : il reste le choix par le portail.
    res = err instanceof SsoError && err.status === 404 ? json({ contexts: [], unsupported: true }) : failure(err)
  }
  if (r.refreshed) writeSession(res, r.session)
  return res
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const id = (v: unknown): string | null => (typeof v === 'string' && UUID.test(v) ? v : null)

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ code: 'CROSS_SITE' }, 403)
  const r = await ready()
  if (r instanceof NextResponse) return r
  const body = await req.json().catch(() => null)
  const tenantId = id(body?.tenantId)
  if (!tenantId) return json({ code: 'BAD_REQUEST' }, 400)
  const organizationId = id(body?.organizationId)
  const locale = body?.locale === 'en' ? 'en' : 'fr'

  const keep = (res: NextResponse) => {
    if (r.refreshed) writeSession(res, r.session)
    return res
  }
  try {
    const next = await switchWorkContext(r.config, r.session.accessToken, { tenantId, organizationId, agencyId: id(body?.agencyId) })
    if (next.mfaRequired) {
      const q = new URLSearchParams({ prompt: 'select_account', locale })
      if (organizationId) q.set('organization_id', organizationId)
      return keep(json({ next: `/api/admin/auth/sso/start?${q}` }))
    }
    const verdict = await verifyPlatformAdmin(next.accessToken)
    if (typeof verdict === 'object') {
      // Sanctionné dans l'espace choisi : l'ancienne session reste en place, la raison est dite.
      await kernelLogout(r.config, next.accessToken, next.refreshToken ?? undefined)
      return keep(json(refusalFields(verdict.refused), 403))
    }
    if (verdict !== 'admin') {
      await kernelLogout(r.config, next.accessToken, next.refreshToken ?? undefined)
      return keep(json({ code: verdict === 'forbidden' ? 'NOT_PLATFORM_ADMIN' : 'CORE_UNAVAILABLE' }, verdict === 'forbidden' ? 403 : 503))
    }
    const claims = jwtClaims(next.accessToken)
    const res = json({ ok: true })
    writeSession(res, {
      ...r.session,
      accessToken: next.accessToken,
      refreshToken: next.refreshToken ?? undefined,
      accessExp: typeof claims.exp === 'number' ? claims.exp * 1000 : Date.now() + (next.expiresIn || 900) * 1000,
      refreshExp: next.refreshExpiresIn ? Date.now() + next.refreshExpiresIn * 1000 : undefined,
      organizationId: next.organizationId ?? undefined,
      agencyId: next.agencyId ?? undefined,
      user: { ...r.session.user, id: String(claims.sub ?? r.session.user.id), tenantId: claims.tid ? String(claims.tid) : next.tenantId },
    })
    return res
  } catch (err) {
    return keep(failure(err))
  }
}
