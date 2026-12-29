'use client'

import clsx from 'clsx'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import Button from '../ui/Button'
import { Modal } from '../ui/Dialog'
import { EmptyState, Notice } from '../ui/Layout'
import { ErrorState, SkeletonLines } from '../ui/States'

type Context = {
  tenantId: string
  organizationId: string | null
  organizationName: string | null
  organizationCode: string | null
  organizationWide: boolean
  agencies: Array<{ agencyId: string; code: string | null; name: string | null; headquarter: boolean }>
  eligible: boolean
  reason: string | null
  current: boolean
}

const KNOWN = ['NOT_PLATFORM_ADMIN', 'CORE_UNAVAILABLE', 'KERNEL_UNREACHABLE', 'ACCOUNT_RESTRICTED', 'ACCOUNT_SUSPENDED', 'ACCOUNT_BANNED']

/** Changer d'organisation ou d'agence sans se reconnecter : de nouveaux jetons, puis la console est rechargée. */
export default function WorkspaceDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('admin.workspace')
  const locale = useLocale()
  const [data, setData] = useState<{ contexts: Context[]; unsupported?: boolean }>()
  const [loadError, setLoadError] = useState<Error>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState<string>()
  const portal = `/api/admin/auth/sso/start?prompt=select_account&locale=${locale}`

  async function load() {
    setLoadError(undefined)
    try {
      const res = await fetch('/api/admin/auth/sso/contexts', { cache: 'no-store', credentials: 'same-origin' })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.message || (KNOWN.includes(body.code) ? t(`errors.${body.code}`) : `HTTP ${res.status}`))
      setData(body)
    } catch (err) {
      setLoadError(err as Error)
    }
  }
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function choose(c: Context, agencyId: string | null, key: string) {
    setBusy(key)
    setError(undefined)
    try {
      const res = await fetch('/api/admin/auth/sso/contexts', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: c.tenantId, organizationId: c.organizationId, agencyId, locale }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(KNOWN.includes(body.code) ? t(`errors.${body.code}`) : body.message || t('errors.generic'))
      // Rechargement complet : plus aucun écran ne doit garder les données de l'ancien contexte.
      window.location.assign(body.next ?? `/${locale}/admin`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(undefined)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t('title')}
      description={t('text')}
      footer={
        <a href={portal} className="text-[13px] font-medium text-adm-ink underline underline-offset-4">
          {t('portal')}
        </a>
      }
    >
      {error && (
        <div className="mb-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      )}
      {loadError ? (
        <ErrorState error={loadError} onRetry={() => void load()} />
      ) : !data ? (
        <SkeletonLines lines={4} />
      ) : data.unsupported ? (
        <Notice tone="info">{t('unsupported')}</Notice>
      ) : data.contexts.length === 0 ? (
        <EmptyState title={t('empty')}>{t('emptyText')}</EmptyState>
      ) : (
        <ul className="max-h-[45vh] space-y-2 overflow-y-auto">
          {data.contexts.map((c) => {
            const base = `${c.tenantId}:${c.organizationId}`
            const choices = [
              ...(c.organizationWide || c.agencies.length === 0 ? [{ id: null as string | null, label: c.agencies.length ? t('whole') : t('open') }] : []),
              ...c.agencies.map((a) => ({ id: a.agencyId as string | null, label: a.name || a.code || a.agencyId.slice(0, 8) })),
            ]
            return (
              <li key={base} className={clsx('rounded-xl border px-4 py-3', c.current ? 'border-adm-accent/60' : 'border-adm-line', !c.eligible && 'opacity-60')}>
                <p className="flex flex-wrap items-center gap-x-3 text-[14px] font-medium text-adm-ink">
                  {c.organizationName || c.organizationCode || t('noOrganization')}
                  {c.current && <span className="text-[12px] font-medium text-adm-accent">{t('current')}</span>}
                </p>
                {c.eligible ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {choices.map((choice) => {
                      const key = `${base}:${choice.id}`
                      return (
                        <Button key={key} size="sm" variant="secondary" loading={busy === key} disabled={!!busy && busy !== key} onClick={() => void choose(c, choice.id, key)}>
                          {choice.label}
                        </Button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-[12.5px] text-adm-mute">{c.reason || t('notEligible')}</p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}
