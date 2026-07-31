export const COOKIE_CONSENT_KEY = 'tiibntick-cookie-consent'
export const COOKIE_CONSENT_VERSION = '1.0'
export const COOKIE_CONSENT_CHANGE_EVENT = 'tiibntick:cookie-consent-change'
export const COOKIE_PREFERENCES_OPEN_EVENT = 'tiibntick:cookie-preferences-open'

export type CookieCategories = {
  necessary: true
  preferences: boolean
  analytics: boolean
  advertising: boolean
}

export type CookieConsentRecord = {
  version: string
  choice: 'accepted' | 'rejected' | 'custom'
  categories: CookieCategories
  updatedAt: string
}

export const defaultRejectedCategories = (): CookieCategories => ({
  necessary: true,
  preferences: false,
  analytics: false,
  advertising: false,
})

export const defaultAcceptedCategories = (): CookieCategories => ({
  necessary: true,
  preferences: true,
  analytics: true,
  advertising: true,
})

export function parseConsent(raw: string | null): CookieConsentRecord | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as CookieConsentRecord
    if (!parsed?.version || !parsed?.categories || !parsed?.choice) return null
    return parsed
  } catch {
    // Legacy plain string: 'accepted' | 'rejected'
    if (raw === 'accepted') {
      return {
        version: COOKIE_CONSENT_VERSION,
        choice: 'accepted',
        categories: defaultAcceptedCategories(),
        updatedAt: new Date(0).toISOString(),
      }
    }
    if (raw === 'rejected') {
      return {
        version: COOKIE_CONSENT_VERSION,
        choice: 'rejected',
        categories: defaultRejectedCategories(),
        updatedAt: new Date(0).toISOString(),
      }
    }
    return null
  }
}

export function readConsent(): CookieConsentRecord | null {
  if (typeof window === 'undefined') return null
  return parseConsent(localStorage.getItem(COOKIE_CONSENT_KEY))
}

export function writeConsent(record: Omit<CookieConsentRecord, 'updatedAt' | 'version'>): CookieConsentRecord {
  const full: CookieConsentRecord = {
    ...record,
    version: COOKIE_CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
    categories: { ...record.categories, necessary: true },
  }
  localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(full))

  // Strictly necessary consent cookie (proof of choice) — 180 days
  const maxAge = 60 * 60 * 24 * 180
  const payload = encodeURIComponent(
    JSON.stringify({
      v: full.version,
      c: full.choice,
      p: full.categories.preferences ? 1 : 0,
      a: full.categories.analytics ? 1 : 0,
      ads: full.categories.advertising ? 1 : 0,
      t: full.updatedAt,
    }),
  )
  document.cookie = `${COOKIE_CONSENT_KEY}=${payload}; path=/; max-age=${maxAge}; SameSite=Lax`

  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_CHANGE_EVENT, { detail: full }))
  return full
}

export function openCookiePreferences() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(COOKIE_PREFERENCES_OPEN_EVENT))
}

export function hasAnalyticsConsent(consent: CookieConsentRecord | null): boolean {
  return Boolean(consent?.categories.analytics)
}

export function hasAdvertisingConsent(consent: CookieConsentRecord | null): boolean {
  return Boolean(consent?.categories.advertising)
}

export function hasPreferencesConsent(consent: CookieConsentRecord | null): boolean {
  return Boolean(consent?.categories.preferences)
}
