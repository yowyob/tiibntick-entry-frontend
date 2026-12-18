'use client'

import clsx from 'clsx'
import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

/** Sans accents ni casse : « yaounde » trouve « Yaoundé ». */
export const normalise = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Tout le texte d'une ligne, sur quelques niveaux (objets et tableaux imbriqués compris). */
function textOf(value: unknown, depth = 0, out: string[] = []): string[] {
  if (value === null || value === undefined || depth > 3) return out
  if (typeof value === 'string' || typeof value === 'number') out.push(String(value))
  else if (typeof value === 'object') for (const v of Object.values(value)) textOf(v, depth + 1, out)
  return out
}

/**
 * « Search & Find » d'une liste : filtre les lignes déjà lues. Tous les mots saisis doivent figurer dans la ligne.
 * `extra` ajoute le texte affiché qui n'est pas dans les données (libellés traduits).
 */
export function useListSearch<T>(rows: T[] | undefined, extra?: (row: T) => unknown, external?: [string, (value: string) => void]) {
  const own = useState('')
  const [query, setQuery] = external ?? own
  const terms = useMemo(() => normalise(query).split(/\s+/).filter(Boolean), [query])
  const latest = useRef(extra)
  latest.current = extra
  const found = useMemo(() => {
    if (!rows || terms.length === 0) return rows
    return rows.filter((row) => {
      const haystack = normalise([...textOf(row), ...textOf(latest.current?.(row))].join(' '))
      return terms.every((term) => haystack.includes(term))
    })
  }, [rows, terms])
  return { query, setQuery, found, searching: terms.length > 0 }
}

/** Champ de recherche d'une liste. « / » y place le curseur, Échap l'efface. */
export default function ListSearch({
  value,
  onChange,
  shown,
  total,
  partial,
  className,
}: {
  value: string
  onChange: (value: string) => void
  shown?: number
  total?: number
  /** La liste est paginée : la recherche ne porte que sur la page affichée, et il faut le dire. */
  partial?: boolean
  className?: string
}) {
  const t = useTranslations('admin.states.search')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return
      // Plusieurs listes peuvent être montées (onglets) : seule celle qui est visible répond.
      if (!input.current || input.current.offsetParent === null) return
      e.preventDefault()
      input.current.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={clsx('min-w-[240px] max-w-md flex-1', className)}>
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-adm-faint" aria-hidden />
        <input
          ref={input}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && (e.preventDefault(), value ? onChange('') : input.current?.blur())}
          aria-label={partial ? t('placeholderPage') : t('placeholder')}
          placeholder={partial ? t('placeholderPage') : t('placeholder')}
          className="h-9 w-full rounded-lg border border-adm-line bg-adm-panel pl-9 pr-9 text-[13.5px] text-adm-ink placeholder:text-adm-faint focus:border-adm-ink/40 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button type="button" onClick={() => { onChange(''); input.current?.focus() }} aria-label={t('clear')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-adm-faint hover:text-adm-ink">
            <X size={13} />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-adm-line px-1.5 font-adm-mono text-[10.5px] text-adm-faint">/</kbd>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {value && total !== undefined ? t('matches', { shown: shown ?? 0, total }) : ''}
      </p>
    </div>
  )
}
