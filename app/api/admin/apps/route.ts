import { NextResponse } from 'next/server'
import { appLinks } from '@/lib/admin/server/apps'
import { readSession } from '@/lib/admin/server/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Le lanceur d'applications, avec l'organisation et l'agence de la session dans les adresses. */
export async function GET() {
  const session = await readSession()
  if (!session) return NextResponse.json({ code: 'NO_SESSION' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  return NextResponse.json({ apps: appLinks(session), sso: session.via === 'sso' }, { headers: { 'Cache-Control': 'no-store' } })
}
