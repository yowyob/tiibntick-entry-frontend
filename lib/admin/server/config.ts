/**
 * Configuration serveur de la plateforme d'administration.
 *
 * Aucune de ces variables ne commence par NEXT_PUBLIC_ : elles restent côté serveur et ne sont jamais
 * envoyées au navigateur (la clé d'API du client « Administrator » en fait partie). Elles sont lues à chaque
 * appel, donc une valeur posée au démarrage du conteneur suffit (pas besoin de reconstruire l'image).
 */

export type AdminConfig = {
  /** URL de base du Core TiiBnTick, sans « / » final. */
  coreUrl: string
  /** Client de plateforme « Administrator » (en-têtes X-Client-Id / X-Api-Key de la passerelle d'authentification). */
  clientId: string
  apiKey: string
  /** Secret qui chiffre le cookie de session (32 caractères minimum). */
  sessionSecret: string
  /** Durée maximale d'une session, en secondes. */
  sessionMaxAge: number
  /** Inactivité avant l'avertissement, puis avant la déconnexion automatique (secondes). */
  idleWarnSeconds: number
  idleLogoutSeconds: number
  /** Cookie « Secure » : vrai par défaut en production, à passer à false pour tester en http local. */
  cookieSecure: boolean
}

export class AdminConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AdminConfigError'
  }
}

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

export function getAdminConfig(): AdminConfig {
  const hours = Number(process.env.ADMIN_SESSION_MAX_AGE_HOURS)
  const positive = (v: string | undefined, fallback: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : fallback)
  const idleLogoutSeconds = positive(process.env.ADMIN_IDLE_LOGOUT_SECONDS, 30 * 60)
  // L'avertissement vient toujours avant la déconnexion.
  const idleWarnSeconds = Math.min(positive(process.env.ADMIN_IDLE_WARN_SECONDS, 10 * 60), Math.max(1, idleLogoutSeconds - 1))
  return {
    coreUrl: (process.env.TNT_CORE_URL ?? '').trim().replace(/\/+$/, ''),
    clientId: (process.env.TNT_ADMIN_CLIENT_ID ?? '').trim(),
    apiKey: (process.env.TNT_ADMIN_API_KEY ?? '').trim(),
    sessionSecret: process.env.ADMIN_SESSION_SECRET ?? '',
    sessionMaxAge: Math.round((Number.isFinite(hours) && hours > 0 ? hours : 8) * 3600),
    idleWarnSeconds,
    idleLogoutSeconds,
    cookieSecure: bool(process.env.ADMIN_COOKIE_SECURE, process.env.NODE_ENV === 'production'),
  }
}

/** Vérifie que tout ce qu'il faut pour parler au Core est présent ; sinon lève une erreur lisible. */
export function requireAdminConfig(): AdminConfig {
  const cfg = getAdminConfig()
  const missing: string[] = []
  if (!cfg.coreUrl) missing.push('TNT_CORE_URL')
  if (!cfg.clientId) missing.push('TNT_ADMIN_CLIENT_ID')
  if (!cfg.apiKey) missing.push('TNT_ADMIN_API_KEY')
  if (cfg.sessionSecret.length < 32) missing.push('ADMIN_SESSION_SECRET (32 caractères minimum)')
  if (missing.length) {
    throw new AdminConfigError(`Configuration de l'administration incomplète : ${missing.join(', ')}.`)
  }
  return cfg
}
