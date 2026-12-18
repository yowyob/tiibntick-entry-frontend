'use client'

import clsx from 'clsx'
import type { ReactNode } from 'react'

export type TabItem = { id: string; label: ReactNode; count?: number | string }

/** Onglets soulignés : l'onglet actif porte le trait d'accent. */
export default function Tabs({ items, value, onChange, className }: { items: TabItem[]; value: string; onChange: (id: string) => void; className?: string }) {
  return (
    <div role="tablist" className={clsx('flex gap-1 overflow-x-auto border-b border-adm-line', className)}>
      {items.map((it) => {
        const active = it.id === value
        return (
          <button
            key={it.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(it.id)}
            className={clsx(
              'relative -mb-px flex shrink-0 items-center gap-2 px-3.5 pb-3 pt-2 text-[13.5px] font-medium transition-colors',
              active ? 'text-adm-ink' : 'text-adm-faint hover:text-adm-mute',
            )}
          >
            {it.label}
            {it.count !== undefined && <span className={clsx('tnum rounded-md px-1.5 py-0.5 text-[11px] leading-none', active ? 'bg-adm-ink text-adm-paper' : 'bg-adm-sunken text-adm-mute')}>{it.count}</span>}
            <span className={clsx('absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-adm-accent transition-opacity', active ? 'opacity-100' : 'opacity-0')} />
          </button>
        )
      })}
    </div>
  )
}
