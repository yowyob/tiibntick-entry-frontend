import { randomUUID } from 'node:crypto'
import type { PendingLogin, YowAuthSsoConfig } from './yowauth-sso'

/**
 * Connexion unifiée Yowyob (SSO) pour la console d'administration. Toutes les variables sont lues côté serveur.
 * Guide : https://auth-dev.yowyob.com/docs/sso — contrat : SSO-CONTRAT.md.
 *
 * Tant que la configuration est incomplète, `ssoConfig()` vaut null et la console garde son formulaire de connexion.
 */

export const PENDING_COOKIE = 'tnt_adm_sso'

let warned = false

export function ssoConfig(): YowAuthSsoConfig | null {
  const config = {
    portalUrl: (process.env.YOWAUTH_URL ?? '').trim(),
    kernelUrl: (process.env.KERNEL_BASE_URL ?? '').trim().replace(/\/+$/, ''),
    clientId: (process.env.KERNEL_CLIENT_ID ?? '').trim(),
    clientSecret: (process.env.KERNEL_CLIENT_API_KEY ?? '').trim(),
    redirectUri: (process.env.YOWAUTH_REDIRECT_URI ?? '').trim(),
  }
  const values = Object.values(config)
  if (values.every(Boolean)) return config
  // Une configuration à moitié remplie est presque toujours une erreur de déploiement : la signaler une fois.
  if (!warned && config.clientId && values.some((v) => !v)) {
    warned = true
    console.warn('[sso] configuration incomplète : la console garde le formulaire de connexion.')
  }
  return null
}

/** Ce qui doit survivre à l'aller-retour vers le portail : la preuve PKCE et la langue de départ. */
export type Pending = PendingLogin & { locale: string }

export const encodePending = (p: Pending) => Buffer.from(JSON.stringify(p)).toString('base64url')

export function decodePending(raw: string | undefined): Pending | null {
  try {
    const v = JSON.parse(Buffer.from(raw ?? '', 'base64url').toString('utf8'))
    if (typeof v.state !== 'string' || typeof v.verifier !== 'string') return null
    return { state: v.state, verifier: v.verifier, locale: v.locale === 'en' ? 'en' : 'fr' }
  } catch {
    return null
  }
}

/** En-têtes d'un appel serveur au Kernel au nom de l'application cliente de ce front. */
export function kernelHeaders(config: YowAuthSsoConfig, extra: Record<string, string> = {}): Record<string, string> {
  return {
    Accept: 'application/json',
    'X-Client-Id': config.clientId,
    'X-Api-Key': config.clientSecret,
    'X-Request-Id': randomUUID(),
    ...extra,
  }
}
