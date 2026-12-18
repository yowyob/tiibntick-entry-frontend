'use client'

import Button from '../ui/Button'
import { Skeleton } from '../ui/Layout'
import clsx from 'clsx'
import { Search, RotateCw } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocale, useTranslations } from 'next-intl'
import { errorText } from '@/lib/admin/client/api'
import { useDebounced } from '@/lib/admin/client/use-query'
import { useAdminSession } from '@/lib/admin/client/use-admin-session'
import { Select } from '../ui/Field'
import { Status } from '../ui/Status'
import { PICKERS } from './registry'
import type { PickerContext, PickerItem, PickerKind } from './types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SIZE = 40
const LIST_W = 380
const CARD_W = 320

type Box = { top: number; left: number; width: number; maxH: number; up: boolean; cardSide: 'right' | 'left' | 'inline' }

function measure(anchor: HTMLElement): Box {
  const r = anchor.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(Math.max(r.width, LIST_W), vw - 16)
  const left = Math.max(8, Math.min(r.right - width, vw - width - 8))
  const below = vh - r.bottom - 12
  const above = r.top - 12
  const up = below < 300 && above > below
  const maxH = Math.max(220, Math.min(up ? above : below, 460))
  const cardSide = left + width + CARD_W + 12 <= vw ? 'right' : left - CARD_W - 12 >= 8 ? 'left' : 'inline'
  return { top: up ? r.top - 6 : r.bottom + 6, left, width, maxH, up, cardSide }
}

/**
 * La liste déroulante d'un sélecteur d'identifiant : elle charge ce que le Core expose, se filtre au fil de la frappe,
 * et affiche à côté, au survol (ou aux flèches du clavier), les informations utiles pour reconnaître l'élément.
 */
export default function PickerPopover({
  anchor,
  kind,
  scopeValue,
  onSelect,
  onClose,
}: {
  anchor: HTMLElement
  kind: PickerKind
  scopeValue?: string
  onSelect: (item: PickerItem) => void
  onClose: () => void
}) {
  const t = useTranslations('admin.picker')
  const st = useTranslations('admin.status')
  const locale = useLocale()
  const me = useAdminSession()
  const def = PICKERS[kind]
  const root = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<Box>(() => measure(anchor))
  const [items, setItems] = useState<PickerItem[]>([])
  const [page, setPage] = useState(0)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const ts = useTranslations('admin.states')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const ctx: PickerContext = useMemo(
    () => ({ tenantId: me?.tenantId, locale, t: (k, v) => t(k as any, v), status: (v) => (st.has(v as any) ? st(v as any) : v) }),
    [me?.tenantId, locale, t, st],
  )
  const filterDef = def.filter?.(ctx)
  const [filter, setFilter] = useState<string>(filterDef?.initial ?? '')
  // Parent : celui du champ voisin s'il est rempli, sinon celui qu'on choisit ici.
  const [ownScope, setOwnScope] = useState('')
  const scopeId = UUID.test((scopeValue ?? '').trim()) ? scopeValue!.trim() : ownScope
  const [scopeItems, setScopeItems] = useState<PickerItem[]>([])

  useLayoutEffect(() => {
    const update = () => setBox(measure(anchor))
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [anchor])

  useEffect(() => {
    const down = (e: MouseEvent) => {
      const n = e.target as Node
      if (!root.current?.contains(n) && !anchor.contains(n)) onClose()
    }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [anchor, onClose])

  // Liste des parents possibles (agences, personnes évaluées) quand le champ voisin n'en donne pas.
  useEffect(() => {
    if (!def.scope || UUID.test((scopeValue ?? '').trim())) return
    let live = true
    PICKERS[def.scope.kind].load({ ctx, page: 0, size: 100 }).then((r) => live && setScopeItems(r)).catch(() => undefined)
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, scopeValue])

  const needsScope = !!def.scope && !def.scope.optional && !scopeId
  const settled = useDebounced(query.trim(), 350)
  const term = def.searchable ? settled : ''
  useEffect(() => setPage(0), [term])
  useEffect(() => {
    if (needsScope) {
      setItems([])
      setLoading(false)
      return
    }
    let live = true
    setLoading(true)
    setError(undefined)
    def
      .load({ ctx, page, size: SIZE, filter, scopeId: scopeId || undefined, q: term || undefined })
      .then((r) => {
        if (!live) return
        setItems((prev) => (page === 0 ? r : [...prev, ...r]))
        setMore(!!def.paged && r.length >= SIZE)
        setLoading(false)
      })
      .catch((e) => {
        if (!live) return
        setError(errorText(e))
        setLoading(false)
      })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, page, filter, scopeId, ctx.tenantId, attempt, term])

  const changeFilter = (v: string) => {
    setFilter(v)
    setPage(0)
    setActive(0)
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((i) => [i.id, i.title, i.subtitle, i.status, ...i.facts.map((f) => (typeof f.value === 'string' ? f.value : ''))].some((x) => x && String(x).toLowerCase().includes(q)))
  }, [items, query])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const current = shown[active]

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      e.preventDefault()
      onClose()
      ;(anchor.querySelector('input') as HTMLElement | null)?.focus()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, shown.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && current) {
      e.preventDefault()
      e.stopPropagation()
      onSelect(current)
    }
  }

  const cardLeft = box.cardSide === 'right' ? box.left + box.width + 8 : box.left - CARD_W - 8
  const card =
    current && (
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-adm-serif text-[19px] leading-snug text-adm-ink">{current.title}</p>
            {current.subtitle && <p className="mt-0.5 line-clamp-2 text-[12.5px] text-adm-mute">{current.subtitle}</p>}
          </div>
          {current.status && <Status value={current.status} />}
        </div>
        {current.facts.length > 0 && (
          <dl className="space-y-1.5 border-t border-adm-hair pt-3">
            {current.facts.map((f, i) => (
              <div key={i} className="flex items-baseline justify-between gap-4 text-[12.5px]">
                <dt className="shrink-0 text-adm-faint">{f.label}</dt>
                <dd className="min-w-0 break-words text-right text-adm-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="break-all border-t border-adm-hair pt-3 font-adm-mono text-[11px] text-adm-faint">{current.id}</p>
      </div>
    )

  return createPortal(
    <div className="adm">
      <div
        ref={root}
        onKeyDown={onKeyDown}
        role="dialog"
        aria-label={t(`kinds.${def.label}`)}
        style={{ position: 'fixed', top: box.up ? undefined : box.top, bottom: box.up ? window.innerHeight - box.top : undefined, left: box.left, width: box.width, maxHeight: box.maxH, zIndex: 70 }}
        className="adm-pop flex flex-col overflow-hidden rounded-xl border border-adm-line bg-adm-panel shadow-[0_18px_48px_-16px_rgba(20,19,15,0.45)]"
      >
        <div className="border-b border-adm-hair p-2.5">
          <div className="relative">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-adm-faint" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search', { kind: t(`kinds.${def.label}`).toLowerCase() })}
              className="h-8 w-full rounded-md border border-adm-line bg-adm-paper pl-8 pr-2.5 text-[13px] text-adm-ink placeholder:text-adm-faint focus:border-adm-ink/40 focus:outline-none"
            />
          </div>
          {(filterDef || (def.scope && !UUID.test((scopeValue ?? '').trim()))) && (
            <div className="mt-2 grid grid-cols-1 gap-2">
              {def.scope && !UUID.test((scopeValue ?? '').trim()) && (
                <Select aria-label={t(`scopes.${def.scope.label}`)} value={ownScope} onChange={(e) => { setOwnScope(e.target.value); setPage(0) }} className="!h-8 !text-[12.5px]">
                  <option value="">{t(`scopes.${def.scope.label}`)}…</option>
                  {scopeItems.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </Select>
              )}
              {filterDef && (
                <Select aria-label={filterDef.label} value={filter} onChange={(e) => changeFilter(e.target.value)} className="!h-8 !text-[12.5px]">
                  {filterDef.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          )}
        </div>

        <div ref={listRef} role="listbox" className="min-h-[120px] flex-1 overflow-y-auto py-1">
          {kind === 'noList' ? (
            <p className="px-4 py-6 text-center text-[13px] text-adm-mute">{t('noList')}</p>
          ) : needsScope ? (
            <p className="px-4 py-6 text-center text-[13px] text-adm-mute">{t('pickScopeFirst', { scope: t(`scopes.${def.scope!.label}`).toLowerCase() })}</p>
          ) : error ? (
            <div role="alert" className="px-4 py-6 text-center">
              <p className="text-[13px] text-adm-bad">{error}</p>
              <Button size="sm" className="mt-3" onClick={() => setAttempt((n) => n + 1)} icon={<RotateCw size={13} />}>{ts('error.retry')}</Button>
            </div>
          ) : loading && items.length === 0 ? (
            <div role="status" aria-busy="true" className="space-y-3 px-3.5 py-3">
              <span className="sr-only">{t('loading')}</span>
              {['w-3/5', 'w-4/5', 'w-1/2', 'w-2/3'].map((w) => (
                <div key={w} className="space-y-1.5">
                  <Skeleton className={`h-3.5 ${w}`} />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
              ))}
            </div>
          ) : shown.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-adm-mute">{t('empty')}</p>
          ) : (
            shown.map((it, i) => (
              <button
                key={it.id}
                type="button"
                role="option"
                aria-selected={i === active}
                data-i={i}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => onSelect(it)}
                className={clsx('flex w-full items-start justify-between gap-3 px-3.5 py-2 text-left transition-colors', i === active ? 'bg-adm-sunken' : 'bg-transparent')}
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-adm-ink">{it.title}</span>
                  {it.subtitle && <span className="block truncate text-[12px] text-adm-mute">{it.subtitle}</span>}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  {it.status && <Status value={it.status} />}
                  <span className="font-adm-mono text-[10.5px] text-adm-faint">{it.id.slice(0, 8)}…</span>
                </span>
              </button>
            ))
          )}
          {more && !loading && (
            <button type="button" onClick={() => setPage((p) => p + 1)} className="block w-full px-4 py-2.5 text-center text-[12.5px] font-medium text-adm-accent hover:bg-adm-sunken">
              {t('more')}
            </button>
          )}
          {loading && items.length > 0 && <p className="py-2 text-center text-[12px] text-adm-faint">{t('loading')}</p>}
        </div>

        <div className="flex items-center justify-between border-t border-adm-hair px-3.5 py-2 text-[11.5px] text-adm-faint">
          <span>{t('count', { n: shown.length })}</span>
          <span>{t('keys')}</span>
        </div>

        {box.cardSide === 'inline' && card && <div className="max-h-[40%] overflow-y-auto border-t border-adm-hair bg-adm-paper p-3.5">{card}</div>}
      </div>

      {box.cardSide !== 'inline' && card && (
        <div
          aria-hidden
          style={{ position: 'fixed', top: Math.max(8, Math.min(box.up ? box.top - 260 : box.top, window.innerHeight - 340)), left: cardLeft, width: CARD_W, zIndex: 70 }}
          className="adm-fade pointer-events-none max-h-[70vh] overflow-y-auto rounded-xl border border-adm-line bg-adm-panel p-4 shadow-[0_18px_48px_-16px_rgba(20,19,15,0.45)]"
        >
          {card}
        </div>
      )}
    </div>,
    document.body,
  )
}
