import { NextResponse } from 'next/server'
import { AdminConfigError } from '@/lib/admin/server/config'
import { readSupportPass } from '@/lib/admin/server/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Pourquoi la connexion vient d'être refusée (compte suspendu ou banni) : code, motif, fin de sanction. Lu dans le
 * laissez-passer « support » ; sans lui (cookie absent ou expiré), 404. Le jeton n'est jamais renvoyé.
 */
export async function GET() {
  try {
    const pass = await readSupportPass()
    if (!pass) return NextResponse.json({ code: 'NONE' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })
    return NextResponse.json({ ...pass.refusal }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    if (err instanceof AdminConfigError) return NextResponse.json({ code: 'ADMIN_NOT_CONFIGURED' }, { status: 503 })
    return NextResponse.json({ code: 'NONE' }, { status: 404 })
  }
}
