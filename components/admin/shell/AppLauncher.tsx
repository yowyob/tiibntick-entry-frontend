'use client'

import clsx from 'clsx'
import { ArrowLeftRight, Bike, Boxes, Briefcase, Building2, Factory, Grip, Link2, ShoppingBag, Store, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { ErrorState, SkeletonLines } from '../ui/States'
import WorkspaceDialog from './WorkspaceDialog'

type App = { id: string; name: string; group: 'tiibntick' | 'yowyob'; href: string }

const ICONS: Record<string, LucideIcon> = { go: Bike, agency: Building2, point: Store, market: ShoppingBag, link: Link2, stockman: Boxes, fabric: Factory, ksm: Briefcase, account: UserRound }

/** La grille des applications (comme chez Google) et, avec le SSO, le changement d'organisation. */
export default function AppLauncher() {
  const t = useTranslations('admin.apps')
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [data, setData] = useState<{ apps: App[]; sso: boolean }>()
  const [error, setError] = useState<Error>()
  const box = useRef<HTMLDivElement>(null)

  // Les adresses portent l'organisation de la session : on les relit à chaque ouverture.
  async function load() {
    setError(undefined)
    try {
      const res = await fetch('/api/admin/apps', { cache: 'no-store', credentials: 'same-origin' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData(await res.json())
    } catch (err) {
      setError(err as Error)
    }
  }

  useEffect(() => {
    if (!open) return
    void load()
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="dialog" aria-expanded={open} aria-label={t('title')} title={t('title')} className="rounded-lg border border-adm-line bg-adm-panel p-2 text-adm-mute transition-colors hover:border-adm-faint/50 hover:text-adm-ink">
        <Grip size={15} />
      </button>
      {open && (
        <div role="dialog" aria-label={t('title')} className="adm-pop fixed inset-x-3 top-[60px] z-30 max-h-[75vh] sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[19rem] overflow-y-auto rounded-xl border border-adm-line bg-adm-panel p-2 shadow-[0_16px_40px_-16px_rgba(20,19,15,0.3)]">
          {error ? (
            <ErrorState error={error} onRetry={() => void load()} />
          ) : !data ? (
            <div className="p-3">
              <SkeletonLines lines={4} />
            </div>
          ) : (
            (['tiibntick', 'yowyob'] as const).map((group, i) => (
              <div key={group} className={clsx(i > 0 && 'mt-1 border-t border-adm-hair pt-1')}>
                <p className="px-2 pb-1 pt-2 text-[10.5px] font-medium uppercase tracking-[0.16em] text-adm-faint">{t(group)}</p>
                <ul className="grid grid-cols-3 gap-1">
                  {data.apps.filter((a) => a.group === group).map((app) => {
                    const Icon = ICONS[app.id] ?? Grip
                    return (
                      <li key={app.id}>
                        <a href={app.href} className="flex h-full flex-col items-center gap-1.5 rounded-lg px-1 py-2.5 text-center text-[11.5px] leading-tight text-adm-mute transition-colors hover:bg-adm-sunken hover:text-adm-ink">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-adm-line bg-adm-paper">
                            <Icon size={17} strokeWidth={1.7} aria-hidden />
                          </span>
                          {app.name.replace('TiiBnTick ', '')}
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))
          )}
          {data?.sso && (
            <button type="button" onClick={() => { setOpen(false); setSwitching(true) }} className="mt-1 flex w-full items-center gap-2.5 border-t border-adm-hair px-2 pb-1 pt-2.5 text-left text-[13px] text-adm-mute transition-colors hover:text-adm-ink">
              <ArrowLeftRight size={14} aria-hidden /> {t('switch')}
            </button>
          )}
        </div>
      )}
      {switching && <WorkspaceDialog onClose={() => setSwitching(false)} />}
    </div>
  )
}
