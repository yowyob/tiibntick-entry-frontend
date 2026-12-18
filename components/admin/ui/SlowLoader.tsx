'use client'

import { Package, X } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import { snapshot, subscribe, type Pending } from '@/lib/admin/client/activity'

/** Au bout de ce délai, l'attente est dite et animée. */
export const SLOW_AFTER_MS = 5_000
const VERY_SLOW_AFTER_MS = 15_000
const EMPTY: Pending[] = []

/**
 * Animation d'attente longue : un colis suit sa route tant qu'une requête de plus de 5 secondes est en cours.
 * Elle ne bloque rien (on peut continuer à naviguer) et se masque à la demande.
 */
export default function SlowLoader() {
  const t = useTranslations('admin.states.slow')
  const pending = useSyncExternalStore(subscribe, snapshot, () => EMPTY)
  const [now, setNow] = useState(0)
  const [dismissed, setDismissed] = useState(0)

  useEffect(() => {
    if (!pending.length) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [pending.length])

  const slow = pending.filter((p) => now - p.startedAt >= SLOW_AFTER_MS && p.id > dismissed)
  const elapsed = slow.length ? now - Math.min(...slow.map((p) => p.startedAt)) : 0
  const write = slow.some((p) => p.write)

  return (
    // La zone d'annonce existe en permanence, sinon un lecteur d'écran ne lit pas son premier message.
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex justify-center px-4">
      {slow.length > 0 && (
        <div className="adm-pop pointer-events-auto w-full max-w-[420px] rounded-xl border border-adm-line bg-adm-panel p-4 shadow-[0_18px_48px_-16px_rgba(20,19,15,0.45)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium text-adm-ink">{write ? t('writeTitle') : t('title')}</p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-adm-mute">
                {write ? t('writeText') : elapsed >= VERY_SLOW_AFTER_MS ? t('verySlow') : t('text')}
              </p>
            </div>
            <button type="button" onClick={() => setDismissed(Math.max(...slow.map((p) => p.id)))} aria-label={t('dismiss')} className="rounded-md p-1 text-adm-faint transition-colors hover:bg-adm-sunken hover:text-adm-ink">
              <X size={14} />
            </button>
          </div>
          <div className="adm-route mt-3" aria-hidden>
            <span className="adm-route-parcel">
              <Package size={14} />
            </span>
          </div>
          <p className="tnum mt-1.5 text-right text-[11.5px] text-adm-faint" aria-hidden>
            {t('elapsed', { seconds: Math.floor(elapsed / 1000) })}
          </p>
        </div>
      )}
    </div>
  )
}
