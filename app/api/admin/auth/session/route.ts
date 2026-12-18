import { NextResponse } from 'next/server'
import { AdminConfigError, requireAdminConfig } from '@/lib/admin/server/config'
import { readSession } from '@/lib/admin/server/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Qui est connecté, depuis quand, et quels sont les délais d'inactivité ? (jamais de jeton dans la réponse) */
export async function GET() {
  try {
    const session = await readSession()
    if (!session) return NextResponse.json({ code: 'NO_SESSION' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
    const cfg = requireAdminConfig()
    return NextResponse.json(
      {
        user: session.user,
        accessExp: session.accessExp,
        loginAt: session.loginAt ?? null,
        lastActive: session.lastActive ?? null,
        now: Date.now(),
        idle: { warnMs: cfg.idleWarnSeconds * 1000, logoutMs: cfg.idleLogoutSeconds * 1000 },
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    if (err instanceof AdminConfigError) return NextResponse.json({ code: 'ADMIN_NOT_CONFIGURED', message: err.message }, { status: 503 })
    throw err
  }
}
