'use client'

import { useEffect, useState } from 'react'
import { Cookie, ChevronDown, ChevronUp, Settings2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/Button'
import { Link } from '@/i18n/navigation'
import {
  COOKIE_PREFERENCES_OPEN_EVENT,
  COOKIE_CONSENT_VERSION,
  defaultAcceptedCategories,
  defaultRejectedCategories,
  readConsent,
  writeConsent,
  type CookieCategories,
} from '@/lib/cookie-consent'

type CategoryKey = keyof Omit<CookieCategories, 'necessary'>

export default function CookieConsent() {
  const t = useTranslations('cookieConsent')
  const [visible, setVisible] = useState(false)
  const [customize, setCustomize] = useState(false)
  const [categories, setCategories] = useState<CookieCategories>(defaultRejectedCategories())

  useEffect(() => {
    const existing = readConsent()
    if (!existing || existing.version !== COOKIE_CONSENT_VERSION) {
      setVisible(true)
      if (existing?.categories) setCategories({ ...existing.categories, necessary: true })
    }

    const onPreferencesOpen = () => {
      const current = readConsent()
      if (current?.categories) setCategories({ ...current.categories, necessary: true })
      setCustomize(true)
      setVisible(true)
    }

    window.addEventListener(COOKIE_PREFERENCES_OPEN_EVENT, onPreferencesOpen)
    return () => window.removeEventListener(COOKIE_PREFERENCES_OPEN_EVENT, onPreferencesOpen)
  }, [])

  const acceptAll = () => {
    writeConsent({ choice: 'accepted', categories: defaultAcceptedCategories() })
    setVisible(false)
    setCustomize(false)
  }

  const rejectAll = () => {
    writeConsent({ choice: 'rejected', categories: defaultRejectedCategories() })
    setVisible(false)
    setCustomize(false)
  }

  const saveCustom = () => {
    writeConsent({ choice: 'custom', categories: { ...categories, necessary: true } })
    setVisible(false)
    setCustomize(false)
  }

  const toggleCategory = (key: CategoryKey) => {
    setCategories((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  if (!visible) return null

  const categoryKeys: CategoryKey[] = ['preferences', 'analytics', 'advertising']

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
      className="fixed inset-x-0 bottom-0 z-[60] p-4 sm:p-6 animate-fade-up"
    >
      <div className="container-main">
        <div className="glass-card p-5 sm:p-6 shadow-2xl border-brand-500/20">
          <div className="flex flex-col gap-5">
            <div className="flex gap-4">
              <div className="hidden sm:flex w-11 h-11 shrink-0 rounded-xl bg-brand-500/15 border border-brand-500/30 items-center justify-center">
                <Cookie size={20} className="text-brand-600" />
              </div>
              <div className="flex-1">
                <h2 id="cookie-consent-title" className="font-semibold text-stone-900 mb-1.5">
                  {t('title')}
                </h2>
                <p id="cookie-consent-description" className="text-stone-500 text-sm leading-relaxed max-w-3xl">
                  {t('description')}{' '}
                  <Link
                    href="/cookies"
                    className="text-brand-600 hover:text-brand-700 underline underline-offset-2 transition-colors"
                  >
                    {t('policy')}
                  </Link>
                  .
                </p>
              </div>
            </div>

            {customize && (
              <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-4 space-y-3">
                <div className="flex items-start justify-between gap-4 py-1">
                  <div>
                    <p className="text-sm font-semibold text-stone-900">{t('categories.necessary')}</p>
                    <p className="text-xs text-stone-500 mt-0.5">{t('categories.necessaryHint')}</p>
                  </div>
                  <span className="text-xs font-medium text-brand-600 bg-brand-500/10 px-2.5 py-1 rounded-lg shrink-0">
                    {t('alwaysOn')}
                  </span>
                </div>

                {categoryKeys.map((key) => (
                  <label
                    key={key}
                    className="flex items-start justify-between gap-4 py-2 border-t border-stone-200 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-stone-900">{t(`categories.${key}`)}</p>
                      <p className="text-xs text-stone-500 mt-0.5">{t(`categories.${key}Hint`)}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={categories[key]}
                      onChange={() => toggleCategory(key)}
                      className="mt-1 h-4 w-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500"
                    />
                  </label>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setCustomize((v) => !v)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-brand-600 transition-colors"
              >
                <Settings2 size={14} />
                {customize ? t('hidePreferences') : t('customize')}
                {customize ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                <Button variant="secondary" onClick={rejectAll} className="w-full sm:w-auto">
                  {t('reject')}
                </Button>
                {customize ? (
                  <Button onClick={saveCustom} className="w-full sm:w-auto">
                    {t('save')}
                  </Button>
                ) : (
                  <Button onClick={acceptAll} className="w-full sm:w-auto">
                    {t('accept')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
