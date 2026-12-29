import { requireAdminConfig } from './config'

/** Message de la personne à l'équipe TiiBnTick : `POST /api/v1/users/me/support-message`, jamais bloqué par le Core (même banni). */
export type SupportOutcome = 'sent' | 'too_many' | 'bad_request' | 'unauthorized' | 'unavailable'

export const SUPPORT_MAX_CHARS = 2000

export async function sendSupportMessage(accessToken: string, body: string): Promise<SupportOutcome> {
  const cfg = requireAdminConfig()
  try {
    const res = await fetch(`${cfg.coreUrl}/api/v1/users/me/support-message`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ body }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    })
    if (res.ok) return 'sent'
    if (res.status === 409 || res.status === 429) return 'too_many'
    if (res.status === 400) return 'bad_request'
    if (res.status === 401) return 'unauthorized'
    return 'unavailable'
  } catch {
    return 'unavailable'
  }
}
