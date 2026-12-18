import { NextRequest, NextResponse } from 'next/server'
import { AdminConfigError, requireAdminConfig } from '@/lib/admin/server/config'
import { refreshSession } from '@/lib/admin/server/gateway'
import { clearSession, readSession, writeSession } from '@/lib/admin/server/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Au-dessous de ce délai avant l'expiration du jeton d'accès, on le renouvelle avec le jeton de rafraîchissement. */
const RENEW_BELOW_MS = 5 * 60_000

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/**
 * Le navigateur signale que la personne est réellement active (souris, clavier, ou bouton « Rester connecté »).
 * On renouvelle alors le jeton avant qu'il n'expire, et on note l'activité : c'est elle, et non les appels de fond,
 * qui repousse la déconnexion automatique pour inactivité.
 */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return NextResponse.json({ code: 'CROSS_SITE' }, { status: 403 })
    const cfg = requireAdminConfig()
    let session = await readSession()
    if (!session) return NextResponse.json({ code: 'NO_SESSION' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })

    if (session.accessExp - Date.now() < RENEW_BELOW_MS) {
      const next = await refreshSession(session)
      if (!next) {
        const res = NextResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
        clearSession(res)
        return res
      }
      session = next
    }
    session = { ...session, lastActive: Date.now() }
    const res = NextResponse.json(
      { accessExp: session.accessExp, loginAt: session.loginAt ?? null, lastActive: session.lastActive, now: Date.now(), idle: { warnMs: cfg.idleWarnSeconds * 1000, logoutMs: cfg.idleLogoutSeconds * 1000 } },
      { headers: { 'Cache-Control': 'no-store' } },
    )
    writeSession(res, session)
    return res
  } catch (err) {
    if (err instanceof AdminConfigError) return NextResponse.json({ code: 'ADMIN_NOT_CONFIGURED', message: err.message }, { status: 503 })
    throw err
  }
}
