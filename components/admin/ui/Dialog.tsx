'use client'

import clsx from 'clsx'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslations } from 'next-intl'

/** Fenêtre modale ou tiroir latéral : Échap ferme, le fond est verrouillé, le focus entre dans la fenêtre. */

function useOverlay(open: boolean, onClose: () => void, panel: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusables = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [])
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables().find((el) => el.dataset.close === undefined)
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      } else if (e.key === 'Tab') {
        const list = focusables()
        if (list.length === 0) return
        const a = list[0]
        const z = list[list.length - 1]
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault()
          z.focus()
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault()
          a.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}

function Portal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return createPortal(<div className="adm">{children}</div>, document.body)
}

type Common = { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode }

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: Common & { size?: 'sm' | 'md' | 'lg' }) {
  const t = useTranslations('admin.common')
  const panel = useRef<HTMLDivElement>(null)
  useOverlay(open, onClose, panel)
  if (!open) return null
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' }[size]
  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 py-[8vh]">
        <div className="adm-fade fixed inset-0 bg-[rgb(var(--adm-scrim)/0.4)] backdrop-blur-[2px]" onClick={onClose} aria-hidden />
        <div ref={panel} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={clsx('adm-pop relative w-full rounded-2xl border border-adm-line bg-adm-panel shadow-[0_24px_60px_-20px_rgba(20,19,15,0.35)]', width)}>
          <div className="flex items-start justify-between gap-4 px-6 pt-5">
            <div className="min-w-0">
              <h2 className="font-adm-serif text-[26px] leading-tight text-adm-ink">{title}</h2>
              {description && <p className="mt-1.5 text-[13.5px] leading-relaxed text-adm-mute">{description}</p>}
            </div>
            <button type="button" data-close onClick={onClose} aria-label={t('close')} className="-mr-2 -mt-1 rounded-lg p-2 text-adm-faint transition-colors hover:bg-adm-sunken hover:text-adm-ink">
              <X size={16} />
            </button>
          </div>
          <div className="px-6 py-5">{children}</div>
          {footer && <div className="flex items-center justify-end gap-2 border-t border-adm-hair px-6 py-4">{footer}</div>}
        </div>
      </div>
    </Portal>
  )
}

export function Drawer({ open, onClose, title, description, children, footer, width = 'max-w-xl' }: Common & { width?: string }) {
  const t = useTranslations('admin.common')
  const panel = useRef<HTMLDivElement>(null)
  useOverlay(open, onClose, panel)
  if (!open) return null
  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex justify-end">
        <div className="adm-fade fixed inset-0 bg-[rgb(var(--adm-scrim)/0.35)] backdrop-blur-[1px]" onClick={onClose} aria-hidden />
        <div ref={panel} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={clsx('adm-slide relative flex h-full w-full flex-col border-l border-adm-line bg-adm-panel shadow-[-24px_0_60px_-30px_rgba(20,19,15,0.3)]', width)}>
          <div className="flex items-start justify-between gap-4 border-b border-adm-hair px-7 pb-5 pt-6">
            <div className="min-w-0">
              <h2 className="font-adm-serif text-[28px] leading-tight text-adm-ink">{title}</h2>
              {description && <p className="mt-1.5 text-[13.5px] text-adm-mute">{description}</p>}
            </div>
            <button type="button" data-close onClick={onClose} aria-label={t('close')} className="-mr-2 rounded-lg p-2 text-adm-faint transition-colors hover:bg-adm-sunken hover:text-adm-ink">
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-7 py-6">{children}</div>
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-adm-hair bg-adm-paper/60 px-7 py-4">{footer}</div>}
        </div>
      </div>
    </Portal>
  )
}
