/** Mises en forme d'affichage (dates, montants, identifiants). */

const loc = (locale: string) => (locale === 'en' ? 'en-GB' : 'fr-FR')

export function formatDateTime(value: unknown, locale: string): string {
  if (!value) return '—'
  const d = new Date(String(value))
  if (Number.isNaN(d.getTime())) return String(value)
  return new Intl.DateTimeFormat(loc(locale), { dateStyle: 'medium', timeStyle: 'short' }).format(d)
}

export function formatDate(value: unknown, locale: string): string {
  if (!value) return '—'
  const d = new Date(String(value))
  if (Number.isNaN(d.getTime())) return String(value)
  return new Intl.DateTimeFormat(loc(locale), { dateStyle: 'medium' }).format(d)
}

export function formatNumber(value: unknown, locale: string, digits = 0): string {
  const n = Number(value)
  if (value === null || value === undefined || value === '' || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat(loc(locale), { maximumFractionDigits: digits }).format(n)
}

export function formatMoney(amount: unknown, currency: unknown, locale: string): string {
  const n = Number(amount)
  if (amount === null || amount === undefined || amount === '' || Number.isNaN(n)) return '—'
  const code = typeof currency === 'string' && /^[A-Z]{3}$/.test(currency) ? currency : 'XAF'
  try {
    return new Intl.NumberFormat(loc(locale), { style: 'currency', currency: code, maximumFractionDigits: code === 'XAF' || code === 'XOF' ? 0 : 2 }).format(n)
  } catch {
    return `${formatNumber(n, locale, 2)} ${code}`
  }
}

/** Début d'un UUID, assez pour le reconnaître. */
export function shortId(id: unknown): string {
  const s = String(id ?? '')
  return s.length > 13 ? `${s.slice(0, 8)}…` : s || '—'
}

/** Date de l'horloge locale au format attendu par `<input type="datetime-local">` → ISO UTC. */
export function localToIso(value: string): string | undefined {
  if (!value) return undefined
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

/** « il y a 3 h », « dans 2 j » : l'ancienneté d'une demande, pour les cartes. */
export function formatAge(value: unknown, locale: string): string {
  const d = new Date(String(value ?? ''))
  if (!value || Number.isNaN(d.getTime())) return ''
  const diff = (d.getTime() - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
  const abs = Math.abs(diff)
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 45) return rtf.format(Math.round(diff / 86400), 'day')
  return rtf.format(Math.round(diff / (86400 * 30)), 'month')
}

/** Nombre d'heures écoulées depuis une date (pour repérer les demandes qui attendent depuis longtemps). */
export function hoursSince(value: unknown): number {
  const t = new Date(String(value ?? '')).getTime()
  return Number.isNaN(t) ? 0 : (Date.now() - t) / 3_600_000
}
