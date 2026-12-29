'use client'

import clsx from 'clsx'
import { CheckCircle2, CloudOff, Lock, PackageX, RotateCw, SearchX, ShieldAlert, TriangleAlert, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { errorText } from '@/lib/admin/client/api'
import type { QueryState } from '@/lib/admin/client/use-query'
import { useAccount } from '../account/AccountProvider'
import Button from './Button'
import { EmptyState, Notice, Skeleton } from './Layout'

/*
 * Les états d'une lecture, les mêmes partout : squelette (chargement), erreur avec réessai, aucun résultat.
 * L'attente de plus de 5 secondes est traitée à part par <SlowLoader>, pour toute requête.
 */

/** Zone en cours de chargement : annoncée aux lecteurs d'écran, le dessin des squelettes restant décoratif. */
export function Loading({ children, className }: { children: ReactNode; className?: string }) {
  const t = useTranslations('admin.states')
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{t('loading')}</span>
      {children}
    </div>
  )
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <Loading className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-adm-line bg-adm-panel p-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-5 w-4/5" />
          <Skeleton className="mt-2 h-4 w-3/5" />
          <Skeleton className="mt-6 h-10 w-full" />
        </div>
      ))}
    </Loading>
  )
}

export function SkeletonLines({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <Loading className={clsx('space-y-3', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={['w-full', 'w-4/5', 'w-11/12', 'w-2/3'][i % 4]} />
      ))}
    </Loading>
  )
}

/** Formulaire ou panneau de réglages : un titre puis des champs en deux colonnes. */
export function SkeletonForm({ fields = 4 }: { fields?: number }) {
  return (
    <Loading className="rounded-xl border border-adm-line bg-adm-panel p-5">
      <Skeleton className="h-4 w-40" />
      <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
    </Loading>
  )
}

export function SkeletonStats({ count = 3 }: { count?: number }) {
  return (
    <Loading className="grid gap-px overflow-hidden rounded-xl border border-adm-line bg-adm-line sm:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-adm-panel px-6 py-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-10 w-20" />
        </div>
      ))}
    </Loading>
  )
}

type Failure = Error & { status?: number; code?: string; refusal?: { kind?: string } }

/**
 * Le refus vient du compte (suspendu ou banni, ou le Core l'a dit ainsi) : un nouvel essai serait refusé de la même façon,
 * donc pas de « Réessayer ». Un compte seulement restreint lit toujours : un 403 en lecture n'a alors rien à voir avec lui.
 */
function useAccountRefusal(error: unknown): boolean {
  const { account } = useAccount()
  const e = error as Failure | undefined
  const blocked = account?.status === 'SUSPENDED' || account?.status === 'BANNED'
  return e?.status === 403 && (e.refusal?.kind === 'ACCOUNT' || blocked)
}

/** Échec d'une lecture : ce qui s'est passé, le message du Core, et le moyen de réessayer. */
export function ErrorState({ error, onRetry, retrying, note }: { error: unknown; onRetry?: () => void; retrying?: boolean; note?: ReactNode }) {
  const t = useTranslations('admin.states.error')
  const status = (error as Failure | undefined)?.status
  const accountRefusal = useAccountRefusal(error)
  const kind = accountRefusal ? 'account' : status === 403 ? 'forbidden' : status === 404 ? 'missing' : status === 0 || (status ?? 0) >= 502 ? 'offline' : 'generic'
  const Icon = { account: ShieldAlert, forbidden: Lock, missing: PackageX, offline: CloudOff, generic: TriangleAlert }[kind]
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-adm-bad/25 bg-adm-bad/[0.04] px-4 py-3.5">
      <Icon size={17} className="mt-0.5 shrink-0 text-adm-bad" aria-hidden />
      <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed">
        <p className="font-medium text-adm-ink">{t(kind)}</p>
        <p className="mt-0.5 break-words text-adm-mute">{errorText(error)}</p>
        {note && <div className="mt-2 text-adm-mute">{note}</div>}
      </div>
      {onRetry && !accountRefusal && (
        <Button size="sm" onClick={onRetry} loading={retrying} icon={<RotateCw size={13} />}>
          {t('retry')}
        </Button>
      )}
    </div>
  )
}

/** Rechargement en échec alors que d'anciennes données restent à l'écran : le dire, sans les effacer. */
export function StaleNotice({ error, onRetry, retrying }: { error: unknown; onRetry: () => void; retrying?: boolean }) {
  const t = useTranslations('admin.states.error')
  const accountRefusal = useAccountRefusal(error)
  return (
    <Notice tone="warn" title={t('stale')} action={accountRefusal ? undefined : <Button size="sm" onClick={onRetry} loading={retrying}>{t('retry')}</Button>}>
      {errorText(error)}
    </Notice>
  )
}

/** La recherche n'a rien trouvé : à ne pas confondre avec « il n'y a rien » (liste vide). */
export function NoResults({ query, onClear, partial }: { query: string; onClear: () => void; partial?: boolean }) {
  const t = useTranslations('admin.states.search')
  return (
    <EmptyState icon={<SearchX size={19} />} title={t('noneTitle', { query })} action={<Button size="sm" onClick={onClear}>{t('clear')}</Button>}>
      {partial ? t('noneOnPage') : t('noneText')}
    </EmptyState>
  )
}

/** Réponse à une décision : ce qui vient d'être fait, et sur quoi. */
export function Outcome({ title, children, onClose }: { title: ReactNode; children?: ReactNode; onClose: () => void }) {
  const t = useTranslations('admin.states.outcome')
  return (
    <div role="status" className="adm-pop flex items-start gap-3 rounded-xl border border-adm-ok/25 bg-adm-ok/[0.05] px-4 py-3">
      <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-adm-ok" aria-hidden />
      <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed">
        <p className="font-medium text-adm-ink">{title}</p>
        {children && <div className="mt-0.5 text-adm-mute">{children}</div>}
      </div>
      <button type="button" onClick={onClose} aria-label={t('dismiss')} className="rounded-md p-1 text-adm-faint hover:bg-adm-sunken hover:text-adm-ink">
        <X size={14} />
      </button>
    </div>
  )
}

/**
 * Affiche une lecture dans son état du moment : squelette au premier chargement, erreur avec réessai, puis le contenu
 * (estompé pendant un rechargement, et signalé comme périmé si ce rechargement échoue).
 */
export function AsyncBlock<T>({ query, skeleton, children }: { query: QueryState<T>; skeleton?: ReactNode; children: (data: T) => ReactNode }) {
  const { data, error, loading, reload } = query
  if (data === undefined) {
    if (error) return <ErrorState error={error} onRetry={reload} retrying={loading} />
    return <>{skeleton ?? <SkeletonLines />}</>
  }
  return (
    <div className="space-y-3">
      {error && <StaleNotice error={error} onRetry={reload} retrying={loading} />}
      <div aria-busy={loading} className={clsx('transition-opacity duration-200', loading && 'opacity-50')}>
        {children(data)}
      </div>
    </div>
  )
}
