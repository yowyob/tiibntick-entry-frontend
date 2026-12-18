import type { NextRequest } from 'next/server'
import { configFailure, fail, failFrom, finishLogin, gatewayPost } from '@/lib/admin/server/login-flow'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Étape 2 : code reçu par e-mail (double authentification). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const mfaToken = String(body?.mfaToken ?? '').trim()
    const code = String(body?.code ?? '').replace(/\s+/g, '')
    if (!mfaToken || !code) return fail(400, 'MISSING_CODE', 'Code de vérification requis.')
    const confirmed = await gatewayPost('/login/mfa/confirm', { mfaToken, code })
    if (!confirmed.ok) return failFrom(confirmed, 'Code invalide ou expiré.')
    return finishLogin(confirmed.data)
  } catch (err) {
    return configFailure(err) ?? fail(500, 'MFA_FAILED', err instanceof Error ? err.message : 'Erreur de vérification.')
  }
}
