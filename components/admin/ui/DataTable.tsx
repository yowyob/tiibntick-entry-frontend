'use client'

import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import Button from './Button'
import { EmptyState } from './Layout'
import { ErrorState } from './States'

export type Column<T> = {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
  /** Colonne repliée sur mobile. */
  hideBelow?: 'md' | 'lg'
}

export default function DataTable<T>({
  columns,
  rows,
  loading,
  error,
  onRetry,
  rowKey,
  onRowClick,
  empty,
  skeletonRows = 6,
}: {
  columns: Column<T>[]
  rows: T[] | undefined
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  rowKey: (row: T, index: number) => string
  onRowClick?: (row: T) => void
  empty?: ReactNode
  skeletonRows?: number
}) {
  const t = useTranslations('admin.common')
  const ts = useTranslations('admin.states')
  const hide = (c: Column<T>) => (c.hideBelow === 'md' ? 'hidden md:table-cell' : c.hideBelow === 'lg' ? 'hidden lg:table-cell' : '')

  if (error && !rows?.length) {
    return (
      <div className="p-5">
        <ErrorState error={error} onRetry={onRetry} retrying={loading} />
      </div>
    )
  }

  if (!loading && rows && rows.length === 0) {
    return <>{empty ?? <EmptyState icon={<Inbox size={18} />} title={t('emptyTitle')}>{t('emptyText')}</EmptyState>}</>
  }

  return (
    <div className="overflow-x-auto" aria-busy={loading}>
      {loading && !rows?.length && <span role="status" className="sr-only">{ts('loading')}</span>}
      <table className="w-full border-collapse text-left text-[13.5px]">
        <thead>
          <tr className="border-b border-adm-line">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={clsx('whitespace-nowrap px-5 py-2.5 text-[11.5px] font-medium uppercase tracking-[0.08em] text-adm-faint', c.align === 'right' && 'text-right', hide(c))}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={clsx('transition-opacity duration-200', loading && rows?.length ? 'opacity-50' : 'opacity-100')}>
          {loading && !rows?.length
            ? Array.from({ length: skeletonRows }).map((_, i) => (
                <tr key={i} className="border-b border-adm-hair last:border-0">
                  {columns.map((c, j) => (
                    <td key={c.key} className={clsx('px-5 py-3.5', hide(c))}>
                      <div className="adm-skeleton h-3.5" style={{ width: `${55 + ((i * 7 + j * 13) % 40)}%` }} />
                    </td>
                  ))}
                </tr>
              ))
            : rows?.map((row, i) => (
                <tr
                  key={rowKey(row, i)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRowClick(row)) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={clsx('border-b border-adm-hair last:border-0 transition-colors', onRowClick && 'cursor-pointer hover:bg-adm-sunken/60 focus-visible:bg-adm-sunken/60')}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={clsx('px-5 py-3 align-middle text-adm-ink', c.align === 'right' && 'text-right', hide(c), c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pager({ page, onPage, hasNext, loading, count, total }: { page: number; onPage: (p: number) => void; hasNext: boolean; loading?: boolean; count?: number; total?: number | null }) {
  const t = useTranslations('admin.common')
  if (page === 0 && !hasNext) return count !== undefined ? <div className="border-t border-adm-hair px-5 py-3 text-[12.5px] text-adm-faint">{t('results', { count })}</div> : null
  return (
    <div className="flex items-center justify-between border-t border-adm-hair px-5 py-3">
      <p className="text-[12.5px] text-adm-faint">
        {t('page', { page: page + 1 })}
        {total != null && ` · ${t('results', { count: total })}`}
      </p>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="secondary" disabled={page === 0 || loading} onClick={() => onPage(page - 1)} icon={<ChevronLeft size={14} />} aria-label={t('previous')}>
          {t('previous')}
        </Button>
        <Button size="sm" variant="secondary" disabled={!hasNext || loading} onClick={() => onPage(page + 1)} aria-label={t('next')}>
          {t('next')}
          <ChevronRight size={14} />
        </Button>
      </div>
    </div>
  )
}
