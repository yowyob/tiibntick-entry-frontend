import type { NextRequest } from 'next/server'
import { configFailure, fail, failFrom, finishLogin, gatewayPost } from '@/lib/admin/server/login-flow'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Étape 1 bis : le compte a plusieurs espaces, l'administrateur en choisit un. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const selectionToken = String(body?.selectionToken ?? '').trim()
    const contextId = String(body?.contextId ?? '').trim()
    if (!selectionToken || !contextId) return fail(400, 'MISSING_CONTEXT', 'Espace de connexion requis.')
    const payload: Record<string, string> = { selectionToken, contextId }
    if (body?.organizationId) payload.organizationId = String(body.organizationId)
    const chosen = await gatewayPost('/select-context', payload)
    if (!chosen.ok) return failFrom(chosen, 'Connexion impossible.')
    return finishLogin(chosen.data)
  } catch (err) {
    return configFailure(err) ?? fail(500, 'LOGIN_FAILED', err instanceof Error ? err.message : 'Erreur de connexion.')
  }
}
