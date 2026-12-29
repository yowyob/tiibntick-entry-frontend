/**
 * Statut de la personne connectée côté console : sanction (restreint, suspendu, banni) et refus du Core.
 * Les refus sont repérés une fois pour toutes dans le client d'API (api.ts) et annoncés par un évènement ; le bandeau
 * du compte (AccountProvider) les écoute.
 */
import { accountRefusalFromFields, readRefusalBody, type AccountRefusal, type AccountStanding, type Refusal } from '../refusal'

export type { AccountRefusal, AccountStanding, Refusal }

export type MyAccount = {
  status: 'ACTIVE' | AccountStanding
  statusReason?: string | null
  statusUntil?: string | null
  identityVerified: boolean
  /** `true` quand le statut a été déduit d'un refus du Core (la lecture de « mon compte » étant elle-même refusée). */
  fromRefusal?: boolean
}

export const REFUSAL_EVENT = 'tnt:account-refusal'

/** Normalise `GET /api/v1/users/me` (enveloppe ApiResponse ou objet nu). */
export function toMyAccount(raw: any): MyAccount {
  const d = raw?.data?.status ? raw.data : raw?.status ? raw : (raw?.data ?? raw ?? {})
  const status = String(d.status ?? 'ACTIVE').toUpperCase()
  return {
    status: (['RESTRICTED', 'SUSPENDED', 'BANNED'].includes(status) ? status : 'ACTIVE') as MyAccount['status'],
    statusReason: d.statusReason ?? null,
    statusUntil: d.statusUntil ?? null,
    identityVerified: d.identityVerified === true || String(d.identityStatus ?? '').toUpperCase() === 'VERIFIED',
  }
}

export const accountFromRefusal = (r: AccountRefusal): MyAccount => ({
  status: r.status,
  statusReason: r.reason ?? null,
  statusUntil: r.until ?? null,
  identityVerified: false,
  fromRefusal: true,
})

/** Un compte restreint lit mais n'écrit pas ; suspendu ou banni ne fait rien (sauf écrire au support). */
export const canWrite = (a?: Pick<MyAccount, 'status'> | null): boolean => !a || a.status === 'ACTIVE'
export const isSanctioned = (a?: Pick<MyAccount, 'status'> | null): boolean => !!a && a.status !== 'ACTIVE'

export function readRefusal(status: number | undefined, body: unknown): Refusal | null {
  return readRefusalBody(status, body)
}

export function emitRefusal(refusal: Refusal): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<Refusal>(REFUSAL_EVENT, { detail: refusal }))
}

/** Phrase courte d'un refus, dans la langue de la page : posée par l'enveloppe de la console (qui a les traductions). */
let refusalText: ((r: Refusal) => string) | null = null
export function setRefusalTranslator(fn: ((r: Refusal) => string) | null): void {
  refusalText = fn
}
export function describeRefusal(r: Refusal): string | null {
  return refusalText ? refusalText(r) : null
}

/** Le refus décrit par les champs d'une réponse du serveur de ce front (`code`, `reason`, `until`). */
export function refusalFromFields(fields: { code?: unknown; reason?: unknown; until?: unknown }): AccountRefusal | null {
  return accountRefusalFromFields(fields)
}
