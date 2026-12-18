'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslations } from 'next-intl'
import clsx from 'clsx'
import { useTheme } from '@/components/providers/ThemeProvider'
import type { ThemePreference } from '@/lib/theme'

const ITEMS: { value: ThemePreference; icon: typeof Sun }[] = [
  { value: 'light', icon: Sun },
  { value: 'system', icon: Monitor },
  { value: 'dark', icon: Moon },
]

/** Choix du thème : clair, système, sombre. `variant="admin"` reprend les jetons de la console. */
export default function ThemeToggle({ variant = 'site' }: { variant?: 'site' | 'admin' }) {
  const t = useTranslations('theme')
  const { preference, setPreference } = useTheme()
  const admin = variant === 'admin'
  return (
    <div
      role="radiogroup"
      aria-label={t('label')}
      className={clsx(
        'flex items-center gap-0.5 rounded-lg border p-0.5',
        admin ? 'border-adm-line bg-adm-panel' : 'border-stone-200 bg-surface',
      )}
    >
      {ITEMS.map(({ value, icon: Icon }) => {
        const on = preference === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t(value)}
            title={t(value)}
            onClick={() => setPreference(value)}
            className={clsx(
              'flex h-6 w-6 items-center justify-center rounded-md transition-colors',
              admin
                ? on ? 'bg-adm-ink text-adm-paper' : 'text-adm-faint hover:text-adm-ink'
                : on ? 'bg-brand-500/15 text-brand-600' : 'text-stone-500 hover:text-stone-900',
            )}
          >
            <Icon size={13} />
          </button>
        )
      })}
    </div>
  )
}
