'use client'

import { ChevronRight, RotateCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { getPage } from '@/lib/admin/client/api'
import type { ListPage } from '@/lib/admin/client/api'
import { useDebounced, useQuery } from '@/lib/admin/client/use-query'
import EntityDetails from './EntityDetails'
import Button from './ui/Button'
import DataTable, { Pager } from './ui/DataTable'
import type { Column } from './ui/DataTable'
import { Drawer } from './ui/Dialog'
import { Input, Select } from './ui/Field'
import ListSearch, { useListSearch } from './ui/ListSearch'
import { NoResults, Outcome, StaleNotice } from './ui/States'
import { Panel } from './ui/Layout'
import CaseActions from './cases/CaseActions'
import type { ActionDef, FilterDef } from './cases/types'

export type { ActionDef, ActionField, FilterDef } from './cases/types'

type Props<T> = {
  /** Chemin Core de la liste (ex. /api/v1/admin/deliveries). */
  path?: string
  /** Lecture personnalisée (quand la forme de la réponse demande un traitement). */
  fetchRows?: (filters: Record<string, string>, page: number, size: number) => Promise<T[]>
  filters?: FilterDef[]
  /** Paramètres fixes ajoutés à chaque lecture. */
  fixedQuery?: Record<string, string | number | boolean | undefined>
  columns: Column<T>[]
  rowKey: (row: T, index: number) => string
  pageSize?: number
  paginate?: boolean
  detailTitle?: (row: T) => ReactNode
  detail?: (row: T) => ReactNode
  hideFields?: string[]
  drawerWidth?: string
  actions?: ActionDef<T>[]
  title?: ReactNode
  description?: ReactNode
  headerExtra?: ReactNode | ((api: { reload: () => void }) => ReactNode)
  empty?: ReactNode
  /** Filtre fait côté navigateur sur la page lue. */
  clientFilter?: (row: T, filters: Record<string, string>) => boolean
  /** La route sait chercher (`q`) sur toute la liste ; sans `X-Total-Count`, on en reste à la page affichée. */
  serverSearch?: boolean
  /** La route accepte `q` mais ne renvoie pas `X-Total-Count` : on lui envoie la saisie et on filtre aussi ici. */
  widenSearch?: boolean
  index?: number
}

export default function ResourceList<T extends Record<string, any>>({
  path,
  fetchRows,
  filters = [],
  fixedQuery,
  columns,
  rowKey,
  pageSize = 25,
  paginate = true,
  detailTitle,
  detail,
  hideFields,
  drawerWidth,
  actions = [],
  title,
  description,
  headerExtra,
  empty,
  clientFilter,
  serverSearch,
  widenSearch,
  index,
}: Props<T>) {
  const t = useTranslations('admin.common')
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(filters.map((f) => [f.key, f.initial ?? ''])))
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<T | null>(null)

  // Les champs texte sont retardés ; les listes déroulantes s'appliquent tout de suite.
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
  // Vrai dès qu'une réponse porte le total : ce Core-là sait aussi chercher sur toute la liste.
  const [remote, setRemote] = useState(false)
  const settled = useDebounced(search.trim(), 380)
  const term = widenSearch || (serverSearch && remote) ? settled : ''

  useEffect(() => setPage(0), [applied, term])

  const q = useQuery<ListPage<T>>(async () => {
    if (fetchRows) return { items: await fetchRows(applied, page, pageSize), total: null }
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
  const rows = useMemo(() => (items && clientFilter ? items.filter((r) => clientFilter(r, applied)) : items), [items, clientFilter, applied])

  const local = useListSearch(rows, undefined, [search, setSearch])
  const { query, setQuery, searching } = local
  // Recherche faite par le Core : ses résultats font foi (il regarde aussi des champs absents des lignes).
  const found = serverSearch && remote ? rows : local.found
  const [outcome, setOutcome] = useState<{ message: string; subject?: ReactNode }>()
  const hasNext = total !== null ? (page + 1) * pageSize < total : (items?.length ?? 0) >= pageSize
  const partial = !(serverSearch && remote) && paginate && (page > 0 || hasNext)

  const toolbar = (
    <>
      {typeof headerExtra === 'function' ? headerExtra({ reload: q.reload }) : headerExtra}
      <Button size="sm" variant="ghost" onClick={q.reload} loading={q.loading && !!q.data} icon={<RotateCw size={13} />} aria-label={t('refresh')}>
        {t('refresh')}
      </Button>
    </>
  )

  return (
    <>
      <Panel index={index} flush title={title} description={description} actions={title ? toolbar : undefined}>
        {(filters.length > 0 || !title) && (
          <div className="flex flex-wrap items-end gap-3 border-b border-adm-hair px-5 py-4">
            {filters.map((f) =>
              f.type === 'select' ? (
                <Select key={f.key} label={f.label} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} wrapperClassName="min-w-[170px]">
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input key={f.key} type={f.type === 'date' ? 'date' : 'text'} label={f.label} placeholder={f.placeholder} value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} wrapperClassName="min-w-[210px]" />
              ),
            )}
            {!title && <div className="ml-auto flex items-center gap-2">{toolbar}</div>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-b border-adm-hair px-5 py-3">
          <ListSearch value={query} onChange={setQuery} shown={found?.length} total={rows?.length} partial={partial} />
          {searching && !(serverSearch && remote) && rows && found && <span className="text-[12.5px] text-adm-faint">{t('matching', { shown: found.length, total: rows.length })}</span>}
        </div>
        {(outcome || (q.error && !!rows?.length)) && (
          <div className="space-y-3 border-b border-adm-hair px-5 py-3">
            {outcome && (
              <Outcome title={outcome.message} onClose={() => setOutcome(undefined)}>
                {outcome.subject}
              </Outcome>
            )}
            {q.error && !!rows?.length && <StaleNotice error={q.error} onRetry={q.reload} retrying={q.loading} />}
          </div>
        )}

        {searching && found?.length === 0 ? (
          <NoResults query={query} onClear={() => setQuery('')} partial={partial} />
        ) : (
          <DataTable<T>
            columns={detail || detailTitle || actions.length ? [...columns, { key: '_open', header: '', align: 'right', cell: () => <ChevronRight size={15} className="ml-auto text-adm-faint" /> }] : columns}
            rows={found}
            loading={q.loading}
            error={q.error}
            onRetry={q.reload}
            rowKey={rowKey}
            onRowClick={detail || detailTitle || actions.length ? setSelected : undefined}
            empty={empty}
          />
        )}
        {paginate && <Pager page={page} onPage={setPage} hasNext={hasNext} loading={q.loading} count={total ?? found?.length} total={total} />}
      </Panel>

      <Drawer
        width={drawerWidth}
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? detailTitle?.(selected) ?? t('details') : ''}
        footer={selected && actions.some((x) => !x.show || x.show(selected)) ? <CaseActions row={selected} actions={actions} onDone={(message) => { setOutcome({ message, subject: selected ? detailTitle?.(selected) : undefined }); setSelected(null); q.reload() }} /> : undefined}
      >
        {selected && (detail ? detail(selected) : <EntityDetails row={selected} hide={hideFields} />)}
      </Drawer>

    </>
  )
}

/** Options d'une liste de statuts : « Tous » puis chaque statut traduit. */
export function useStatusOptions(values: string[]) {
  const status = useTranslations('admin.status')
  const common = useTranslations('admin.common')
  return statusOptions(common('all'), values, (v) => (status.has(v) ? status(v) : v))
}

export function statusOptions(all: string, values: string[], labelOf: (v: string) => string): Array<{ value: string; label: string }> {
  return [{ value: '', label: all }, ...values.map((v) => ({ value: v, label: labelOf(v) }))]
}

