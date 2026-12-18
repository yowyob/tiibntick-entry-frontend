'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

/* États d'une route du site vitrine : chargement, erreur et page introuvable. */

const button = 'inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium transition-colors'

/** Squelette de page, puis au bout de 5 secondes une animation qui dit que cela prend du temps. */
export function SiteLoading() {
  const t = useTranslations('system')
  return (
    <div role="status" aria-busy="true" className="mx-auto max-w-6xl px-6 py-28">
      <span className="sr-only">{t('loading')}</span>
      <div aria-hidden className="motion-safe:animate-pulse">
        <div className="h-3 w-28 rounded bg-stone-200" />
        <div className="mt-6 h-10 w-3/4 rounded bg-stone-200" />
        <div className="mt-3 h-10 w-1/2 rounded bg-stone-200" />
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 rounded-xl bg-stone-100" />
          ))}
        </div>
      </div>
      <div className="slow-note mt-10 flex flex-col items-center gap-3 text-center">
        <span aria-hidden className="h-8 w-8 rounded-full border-2 border-stone-200 border-t-brand-600 motion-safe:animate-spin" />
        <p className="text-sm text-stone-600">{t('slow')}</p>
      </div>
    </div>
  )
}

export function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('system')
  useEffect(() => console.error(error), [error])
  return (
    <div role="alert" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold text-stone-900">{t('errorTitle')}</h1>
      <p className="mt-3 text-sm leading-relaxed text-stone-600">{t('errorText')}</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-stone-500">{error.digest}</p>}
      <button type="button" onClick={reset} className={`${button} mt-7 bg-brand-600 text-white hover:bg-brand-700`}>
        {t('retry')}
      </button>
    </div>
  )
}

export function SiteNotFound() {
  const t = useTranslations('system')
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium text-brand-600">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-stone-900">{t('notFoundTitle')}</h1>
      <p className="mt-3 text-sm leading-relaxed text-stone-600">{t('notFoundText')}</p>
      <Link href="/" className={`${button} mt-7 bg-brand-600 text-white hover:bg-brand-700`}>
        {t('home')}
      </Link>
    </div>
  )
}
