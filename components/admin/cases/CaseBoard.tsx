'use client'

import { CheckCheck, KeyRound, RotateCw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { errorText, getPage } from '@/lib/admin/client/api'
import type { ListPage } from '@/lib/admin/client/api'
import { useDebounced, useQuery } from '@/lib/admin/client/use-query'
import EntityDetails from '../EntityDetails'
import Button from '../ui/Button'
import { Pager } from '../ui/DataTable'
import { Drawer } from '../ui/Dialog'
import UuidField from '../pickers/UuidField'
import type { PickerKind } from '../pickers/types'
import { Input, Select } from '../ui/Field'
import ListSearch, { useListSearch } from '../ui/ListSearch'
import { ErrorState, NoResults, Outcome, SkeletonCards, StaleNotice } from '../ui/States'
import { EmptyState, Notice, DescriptionList } from '../ui/Layout'
import CaseActions from './CaseActions'
import CaseCard from './CaseCard'
import type { ActionDef, CaseCardModel, FilterDef, SummaryItem } from './types'

type Props<T> = {
  /** Chemin Core de la liste, ou une lecture personnalisée quand la réponse demande un traitement. */
  path?: string
  /** Reçoit aussi `q` dans les filtres quand le Core sait chercher. */
  fetchRows?: (filters: Record<string, string>, page: number, size: number) => Promise<T[] | ListPage<T>>
  /** La route sait chercher (`q`) sur toute la file ; sans total dans la réponse, on en reste à la page affichée. */
  serverSearch?: boolean
  fixedQuery?: Record<string, string | number | boolean | undefined>
  filters?: FilterDef[]
  paginate?: boolean
  pageSize?: number
  /** Filtre fait dans le navigateur sur la page lue (par exemple « seulement les demandes ouvertes »). */
  clientFilter?: (row: T, filters: Record<string, string>) => boolean
  /** Ordre d'affichage : par défaut, tel que le Core le renvoie. */
  sort?: (a: T, b: T) => number
  rowKey: (row: T, index: number) => string
  card: (row: T) => CaseCardModel
  /** Titre de la fiche. */
  caseTitle: (row: T) => ReactNode
  /** Les faits à lire avant de décider (en haut de la fiche). */
  summary?: (row: T) => SummaryItem[]
  /** Contenu propre au cas : historique, preuves, sous-demandes… */
  caseBody?: (row: T, api: { close: () => void; reload: () => void }) => ReactNode
  actions?: ActionDef<T>[]
  hideFields?: string[]
  drawerWidth?: string
  /** Message quand il n'y a rien à traiter. */
  emptyTitle?: ReactNode
  emptyText?: ReactNode
  /** Averti à chaque lecture : sert aux pastilles de comptage des onglets. */
  onLoaded?: (rows: T[]) => void
  /** Texte avant la liste (nombre de demandes). */
  countLabel?: (n: number) => string
  /**
   * Ouvrir un cas par son identifiant (ou sa référence), sans passer par les cartes : l'entrée directe reste toujours
   * disponible, pour un cas qui n'est pas dans la file ou dont on connaît déjà l'identifiant.
   */
  lookup?: { label: string; placeholder?: string; picker?: PickerKind; find: (value: string) => Promise<T> }
  /** Explication affichée sous l'erreur de chargement (par exemple « route réservée au client plateforme »). */
  errorNote?: (error: Error & { status?: number }) => ReactNode
}

/**
 * Le tableau de bord d'une file de validation : les demandes se chargent seules, en cartes ; un clic ouvre la fiche
 * de la demande et ses décisions. Aucun identifiant à saisir : c'est la carte qui porte l'identité du cas.
 */
export default function CaseBoard<T extends Record<string, any>>({
  path,
  fetchRows,
  fixedQuery,
  serverSearch,
  filters = [],
  paginate = false,
  pageSize = 24,
  clientFilter,
  sort,
  rowKey,
  card,
  caseTitle,
  summary,
  caseBody,
  actions = [],
  hideFields,
  drawerWidth,
  emptyTitle,
  emptyText,
  onLoaded,
  countLabel,
  lookup,
  errorNote,
}: Props<T>) {
  const t = useTranslations('admin.cases')
  const c = useTranslations('admin.common')
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(filters.map((f) => [f.key, f.initial ?? ''])))
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<T | null>(null)
  const [ref, setRef] = useState('')
  const [finding, setFinding] = useState(false)
  const [findError, setFindError] = useState<string>()

  async function find() {
    if (!lookup || !ref.trim()) return
    setFinding(true)
    setFindError(undefined)
    try {
      setSelected(await lookup.find(ref.trim()))
    } catch (e) {
      setFindError(errorText(e))
    } finally {
      setFinding(false)
    }
  }

  const textKey = filters.filter((f) => f.type !== 'select').map((f) => values[f.key]).join('\u0001')
  const debouncedText = useDebounced(textKey, 380)
  const applied = useMemo(() => {
    const parts = debouncedText.split('\u0001')
    const out: Record<string, string> = {}
    let i = 0
    for (const f of filters) out[f.key] = f.type !== 'select' ? parts[i++] ?? '' : values[f.key]
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedText, ...filters.filter((f) => f.type === 'select').map((f) => values[f.key])])
  const [search, setSearch] = useState('')
  const [remote, setRemote] = useState(false)
  const settled = useDebounced(search.trim(), 380)
  const term = serverSearch && remote ? settled : ''
  useEffect(() => setPage(0), [applied, term])

  const q = useQuery<ListPage<T>>(async () => {
    if (fetchRows) {
      const out = await fetchRows(term ? { ...applied, q: term } : applied, page, pageSize)
      const result = Array.isArray(out) ? { items: out, total: null } : out
      setRemote(result.total !== null)
      return result
    }
    const query: Record<string, string | number | boolean | undefined> = { ...fixedQuery }
    // Un code collé avec une espace en trop ne doit rien faire manquer.
    for (const f of filters) if (applied[f.key]?.trim()) query[f.key] = applied[f.key].trim()
    if (paginate) {
      query.page = page
      query.size = pageSize
    }
    if (term) query.q = term
    const result = await getPage<T>(path as string, query)
    setRemote(result.total !== null)
    return result
  }, [path, page, pageSize, term, JSON.stringify(applied), JSON.stringify(fixedQuery)])
  const items = q.data?.items
  const total = q.data?.total ?? null

  // Les fonctions passées par les pages changent à chaque rendu : on les lit par référence pour que la liste ne soit
  // recalculée (et le comptage des onglets renvoyé) que lorsque les données ou les filtres changent vraiment.
  const latest = useRef({ clientFilter, sort, onLoaded })
  latest.current = { clientFilter, sort, onLoaded }
  const rows = useMemo(() => {
    let r = items ? (latest.current.clientFilter ? items.filter((x) => latest.current.clientFilter!(x, applied)) : items) : undefined
    if (r && latest.current.sort) r = [...r].sort(latest.current.sort)
    return r
  }, [items, applied])

  useEffect(() => {
    // Le compteur d'un onglet compte la file, pas le résultat d'une recherche.
    if (rows && !term) latest.current.onLoaded?.(rows)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows])

  const local = useListSearch(rows, (r) => card(r), [search, setSearch])
  const { query, setQuery, searching } = local
  const byCore = !!serverSearch && remote
  const found = byCore ? rows : local.found
  const hasNext = total !== null ? (page + 1) * pageSize < total : (items?.length ?? 0) >= pageSize
  const [outcome, setOutcome] = useState<{ message: string; subject: ReactNode }>()
  const partial = !byCore && paginate && (page > 0 || hasNext)

  const close = () => setSelected(null)
  const done = (message: string) => {
    if (selected) setOutcome({ message, subject: caseTitle(selected) })
    setSelected(null)
    q.reload()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {filters.map((f) =>
          f.type === 'select' ? (
            <Select key={f.key} label={f.label} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} wrapperClassName="min-w-[190px]">
              {f.options?.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          ) : f.type === 'uuid' ? (
            <UuidField key={f.key} label={f.label} placeholder={f.placeholder} value={values[f.key]} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} kind={typeof f.picker === 'function' ? f.picker(values) : f.picker} wrapperClassName="min-w-[300px]" />
          ) : (
            <Input key={f.key} type={f.type === 'date' ? 'date' : 'text'} label={f.label} placeholder={f.placeholder} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} wrapperClassName="min-w-[210px]" />
          ),
        )}
        <ListSearch value={query} onChange={setQuery} shown={found?.length} total={rows?.length} partial={partial} />
        <div className="ml-auto flex items-center gap-3">
          {rows && found && <span className="text-[13px] text-adm-faint">{searching && !byCore ? t('matching', { shown: found.length, total: rows.length }) : countLabel ? countLabel(rows.length) : t('count', { n: rows.length })}</span>}
          <Button size="sm" variant="ghost" onClick={q.reload} loading={q.loading && !!q.data} icon={<RotateCw size={13} />}>
            {c('refresh')}
          </Button>
        </div>
      </div>

      {lookup && (
        <details className="group rounded-xl border border-adm-line bg-adm-panel/60">
          <summary className="flex cursor-pointer select-none items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-adm-mute transition-colors hover:text-adm-ink">
            <KeyRound size={13} /> {t('lookupTitle')}
          </summary>
          <div className="border-t border-adm-hair p-4">
            <div className="flex items-end gap-3">
              <UuidField label={lookup.label} placeholder={lookup.placeholder} value={ref} onChange={setRef} kind={lookup.picker} onKeyDown={(e) => e.key === 'Enter' && void find()} wrapperClassName="flex-1" />
              <Button variant="primary" loading={finding} disabled={!ref.trim()} onClick={() => void find()}>{t('lookupOpen')}</Button>
            </div>
            {findError && <div className="mt-3"><Notice tone="bad">{findError}</Notice></div>}
          </div>
        </details>
      )}

      {outcome && (
        <Outcome title={outcome.message} onClose={() => setOutcome(undefined)}>
          {outcome.subject}
        </Outcome>
      )}

      {q.error && q.data && <StaleNotice error={q.error} onRetry={q.reload} retrying={q.loading} />}

      {q.error && !q.data ? (
        <ErrorState error={q.error} onRetry={q.reload} retrying={q.loading} note={errorNote?.(q.error as Error & { status?: number })} />
      ) : !rows || !found ? (
        <SkeletonCards />
      ) : rows.length === 0 && !searching ? (
        <EmptyState icon={<CheckCheck size={20} />} title={emptyTitle ?? t('emptyTitle')}>
          {emptyText ?? t('emptyText')}
        </EmptyState>
      ) : found.length === 0 ? (
        <NoResults query={query} onClear={() => setQuery('')} partial={partial} />
      ) : (
        <div aria-busy={q.loading} className={`grid gap-3 sm:grid-cols-2 xl:grid-cols-3 transition-opacity duration-200 ${q.loading ? 'opacity-50' : ''}`}>
          {found.map((r, i) => (
            <CaseCard key={rowKey(r, i)} model={card(r)} index={i} onOpen={() => setSelected(r)} />
          ))}
        </div>
      )}
      {paginate && <Pager page={page} onPage={setPage} hasNext={hasNext} loading={q.loading} count={total ?? rows?.length} total={total} />}

      <Drawer
        width={drawerWidth ?? 'max-w-2xl'}
        open={!!selected}
        onClose={close}
        title={selected ? caseTitle(selected) : ''}
        footer={selected && actions.some((a) => !a.show || a.show(selected)) ? <CaseActions row={selected} actions={actions} onDone={done} /> : undefined}
      >
        {selected && (
          <div className="space-y-7">
            {summary && <DescriptionList items={summary(selected)} />}
            {caseBody?.(selected, { close, reload: q.reload })}
            <details className="group rounded-xl border border-adm-line">
              <summary className="cursor-pointer select-none px-4 py-3 text-[13px] font-medium text-adm-mute transition-colors hover:text-adm-ink">{t('allData')}</summary>
              <div className="border-t border-adm-hair p-4">
                <EntityDetails row={selected} hide={hideFields} />
              </div>
            </details>
          </div>
        )}
      </Drawer>
    </div>
  )
}
