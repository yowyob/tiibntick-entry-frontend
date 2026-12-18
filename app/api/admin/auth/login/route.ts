import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { configFailure, fail, failFrom, finishLogin, gatewayPost } from '@/lib/admin/server/login-flow'
import { ssoConfig } from '@/lib/admin/server/sso/config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Étape 1 : e-mail + mot de passe → contextes de connexion ; un seul contexte est choisi d'office. */
export async function POST(req: NextRequest) {
  // Avec le SSO, ce front ne reçoit plus aucun mot de passe.
  if (ssoConfig()) return fail(410, 'SSO_REQUIRED', 'La connexion se fait avec Yowyob One ID.')
  try {
    const body = await req.json().catch(() => ({}))
    const principal = String(body?.principal ?? '').trim()
    const password = String(body?.password ?? '')
    if (!principal || !password) return fail(400, 'MISSING_CREDENTIALS', 'Adresse e-mail et mot de passe requis.')

    const found = await gatewayPost('/discover-contexts', { principal, password })
    if (!found.ok) return failFrom(found, 'Identifiants incorrects.')

    const selectionToken = String(found.data?.selectionToken ?? '')
    const contexts = (Array.isArray(found.data?.contexts) ? found.data.contexts : []).filter((c: any) => c?.contextId)
    if (!selectionToken || contexts.length === 0) return fail(403, 'NO_CONTEXT', 'Aucun espace de connexion disponible pour ce compte.')

    if (contexts.length > 1) {
      return NextResponse.json({
        step: 'context',
        selectionToken,
        contexts: contexts.map((c: any) => {
          const org = Array.isArray(c.organizations) ? c.organizations[0] : undefined
          return {
            contextId: String(c.contextId),
            organizationId: c.organizationId ? String(c.organizationId) : undefined,
            label: org?.displayName || org?.shortName || org?.organizationCode || c.organizationName || c.label || `Espace ${String(c.tenantId ?? '').slice(0, 8)}`,
            kind: c.kind ? String(c.kind) : undefined,
            tenantId: c.tenantId ? String(c.tenantId) : undefined,
          }
        }),
      })
    }

    const chosen = await gatewayPost('/select-context', { selectionToken, contextId: String(contexts[0].contextId) })
    if (!chosen.ok) return failFrom(chosen, 'Connexion impossible.')
    return finishLogin(chosen.data)
  } catch (err) {
    return configFailure(err) ?? fail(500, 'LOGIN_FAILED', err instanceof Error ? err.message : 'Erreur de connexion.')
  }
}
