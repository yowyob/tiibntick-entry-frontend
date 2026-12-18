import { loginPath } from './api'

/**
 * Ferme la session : au serveur d'abord, puis — avec le SSO — chez Yowyob One ID, sinon sur l'écran de connexion.
 * La sortie ne peut pas échouer : sans réponse du serveur, on retourne tout de même à l'écran de connexion.
 */
export async function signOut(reason?: 'idle'): Promise<void> {
  const login = loginPath()
  let target = `${login}${reason ? `?reason=${reason}` : ''}`
  try {
    const res = await fetch('/api/admin/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason, locale: login.startsWith('/en') ? 'en' : 'fr' }),
    })
    const json = await res.json().catch(() => ({}))
    if (typeof json.redirect === 'string') target = json.redirect
  } finally {
    window.location.assign(target)
  }
}
