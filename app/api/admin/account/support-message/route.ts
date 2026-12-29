import { NextRequest, NextResponse } from 'next/server'
import { AdminConfigError } from '@/lib/admin/server/config'
import { refreshSession } from '@/lib/admin/server/gateway'
import { sameOrigin } from '@/lib/admin/server/proxy'
import { readSession, readSupportPass, writeSession } from '@/lib/admin/server/session'
import { SUPPORT_MAX_CHARS, sendSupportMessage } from '@/lib/admin/server/support'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * Écrire à l'équipe TiiBnTick. Utilise la session de la console ; à défaut (compte suspendu ou banni, qui n'en a pas),
 * le laissez-passer « support » posé au refus de connexion. Cinq messages par heure au plus (409 au-delà).
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ code: 'CROSS_SITE' }, 403)
  let text = ''
  try {
    const parsed = (await req.json()) as { body?: unknown }
    text = typeof parsed?.body === 'string' ? parsed.body.trim() : ''
  } catch {
    /* corps illisible */
  }
  if (!text) return json({ code: 'EMPTY_MESSAGE' }, 400)
  if (text.length > SUPPORT_MAX_CHARS) return json({ code: 'MESSAGE_TOO_LONG' }, 413)

  try {
    let session = await readSession()
    let refreshed = false
    if (session && session.accessExp - Date.now() < 45_000) {
      const next = await refreshSession(session)
      if (next) {
        session = next
        refreshed = true
      }
    }
    const token = session?.accessToken ?? (await readSupportPass())?.accessToken
    if (!token) return json({ code: 'NO_SESSION' }, 401)

    const outcome = await sendSupportMessage(token, text)
    const res =
      outcome === 'sent' ? json({ ok: true }, 202)
      : outcome === 'too_many' ? json({ code: 'TOO_MANY_MESSAGES' }, 409)
      : outcome === 'bad_request' ? json({ code: 'MESSAGE_REFUSED' }, 400)
      : outcome === 'unauthorized' ? json({ code: 'SESSION_EXPIRED' }, 401)
      : json({ code: 'CORE_UNAVAILABLE' }, 502)
    if (refreshed && session) writeSession(res, session)
    return res
  } catch (err) {
    if (err instanceof AdminConfigError) return json({ code: 'ADMIN_NOT_CONFIGURED' }, 503)
    return json({ code: 'CORE_UNAVAILABLE' }, 502)
  }
}
