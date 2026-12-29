/**
 * Refus de compte du Core (D-257 à D-263), lus de la même façon par le serveur (connexion, relais) et par le navigateur.
 *   403 ACCOUNT_RESTRICTED | ACCOUNT_SUSPENDED | ACCOUNT_BANNED → { code, reason, until, support }
 *   403 IDENTITY_REQUIRED                                        → { code, scope }
 * Un refus de compte est un état de la PERSONNE, pas une panne : on l'explique, on ne parle pas d'« erreur ».
 */
export type AccountStanding = 'RESTRICTED' | 'SUSPENDED' | 'BANNED'
export type AccountRefusalCode = 'ACCOUNT_RESTRICTED' | 'ACCOUNT_SUSPENDED' | 'ACCOUNT_BANNED'

export type AccountRefusal = { kind: 'ACCOUNT'; code: AccountRefusalCode; status: AccountStanding; reason?: string; until?: string | null }
export type IdentityRefusal = { kind: 'IDENTITY'; code: 'IDENTITY_REQUIRED'; scope?: string }
export type Refusal = AccountRefusal | IdentityRefusal

const STANDING: Record<AccountRefusalCode, AccountStanding> = {
  ACCOUNT_RESTRICTED: 'RESTRICTED',
  ACCOUNT_SUSPENDED: 'SUSPENDED',
  ACCOUNT_BANNED: 'BANNED',
}

export const isAccountCode = (code: unknown): code is AccountRefusalCode => typeof code === 'string' && code in STANDING

/** Le refus que contient une réponse du Core (statut + corps JSON déjà lu), ou null pour toute autre réponse. */
export function readRefusalBody(status: number | undefined, body: unknown): Refusal | null {
  if (status !== 403 || !body || typeof body !== 'object') return null
  const b = body as Record<string, any>
  const props = b.properties && typeof b.properties === 'object' ? (b.properties as Record<string, any>) : {}
  const code = typeof b.code === 'string' ? b.code : typeof props.code === 'string' ? props.code : ''
  if (isAccountCode(code)) {
    return {
      kind: 'ACCOUNT',
      code,
      status: STANDING[code],
      reason: typeof b.reason === 'string' && b.reason ? b.reason : undefined,
      until: typeof b.until === 'string' ? b.until : null,
    }
  }
  if (code === 'IDENTITY_REQUIRED') {
    return { kind: 'IDENTITY', code, scope: typeof b.scope === 'string' ? b.scope : typeof props.scope === 'string' ? props.scope : undefined }
  }
  return null
}

/** Le même refus sous la forme du corps de réponse du serveur de ce front (`code`, `reason`, `until`). */
export function refusalFields(r: AccountRefusal): { code: AccountRefusalCode; reason?: string; until: string | null } {
  return { code: r.code, reason: r.reason, until: r.until ?? null }
}

export function accountRefusalFromFields(fields: { code?: unknown; reason?: unknown; until?: unknown }): AccountRefusal | null {
  if (!isAccountCode(fields.code)) return null
  return {
    kind: 'ACCOUNT',
    code: fields.code,
    status: STANDING[fields.code],
    reason: typeof fields.reason === 'string' && fields.reason ? fields.reason : undefined,
    until: typeof fields.until === 'string' ? fields.until : null,
  }
}
