/** Clés partagées entre les onglets (événement `storage`) pour que l'activité et la déconnexion se propagent. */
export const ACTIVITY_KEY = 'tnt-adm-activity'
export const LOGOUT_KEY = 'tnt-adm-logout'

export function broadcastLogout() {
  try {
    localStorage.setItem(LOGOUT_KEY, String(Date.now()))
  } catch {}
}

const pad = (n: number) => String(n).padStart(2, '0')

/** « 1 h 12 min », « 10 min 05 s », « 42 s ». */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h} h ${pad(m)} min`
  if (m > 0) return `${m} min ${pad(s)} s`
  return `${s} s`
}

/** « 19:37 » pour un compte à rebours. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}
