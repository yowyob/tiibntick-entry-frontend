'use client'

import clsx from 'clsx'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { get, put, unwrap } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import { REASON_MAX } from '@/lib/admin/rules'
import UserName from '../chat/UserName'
import RulesJournal from '../rules/RulesJournal'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Notice, Panel } from '../ui/Layout'
import { AsyncBlock, SkeletonForm } from '../ui/States'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const MODES = ['OFF', 'OBSERVE', 'ENFORCE'] as const
type Mode = (typeof MODES)[number]

/**
 * Filtre de compte : OFF ne touche à rien, OBSERVE compte les refus qu'ENFORCE prononcerait, ENFORCE refuse les personnes
 * suspendues, bannies et (en écriture) restreintes. Réglage de toute la plateforme, effet sous 15 secondes au plus.
 */
export default function AccountGate() {
  const t = useTranslations('admin.gate')
  const tr = useTranslations('admin.rules')
  const locale = useLocale()
  const toast = useToast()
  const q = useQuery(async () => unwrap<Row>(await get('/api/v1/admin/account-gate')), [])
  const [choice, setChoice] = useState<Mode>('OBSERVE')
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)
  const [journalKey, setJournalKey] = useState(0)

  const current = q.data?.mode as Mode | undefined
  useEffect(() => {
    if (current) setChoice(current)
  }, [current])

  async function apply(reason: string) {
    await put('/api/v1/admin/account-gate', { mode: choice, reason })
    toast.success(t('done'))
    setSaved(true)
    setJournalKey((k) => k + 1)
    q.reload()
  }

  const counter = (v: unknown) => (v === null || v === undefined ? '—' : formatNumber(v, locale))

  return (
    <div className="space-y-6">
      <AsyncBlock query={q} skeleton={<SkeletonForm fields={3} />}>
        {(g) => (
          <div className="space-y-6">
            <Panel title={t('title')} description={t('text')}>
              <div role="radiogroup" aria-label={t('title')} className="grid gap-3 md:grid-cols-3">
                {MODES.map((m) => {
                  const active = choice === m
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => { setChoice(m); setSaved(false) }}
                      className={clsx('rounded-xl border p-4 text-left transition-colors', active ? 'border-adm-ink bg-adm-sunken/70' : 'border-adm-line bg-adm-panel hover:border-adm-faint/60')}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-semibold text-adm-ink">{t(`modes.${m}.label`)}</span>
                        {g.mode === m && <span className="rounded-md bg-adm-ink px-1.5 py-0.5 text-[11px] font-medium leading-none text-adm-paper">{t('inForce')}</span>}
                      </span>
                      <span className="mt-1.5 block text-[13px] leading-snug text-adm-mute">{t(`modes.${m}.text`)}</span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-4 text-[12.5px] leading-snug text-adm-faint">
                {g.chosenByAdministrator ? (
                  <>
                    {t('chosen', { when: formatDateTime(g.updatedAt, locale) })} <UserName id={g.updatedBy} />
                  </>
                ) : (
                  t('fromDeployment', { mode: t(`modes.${g.deploymentDefault}.label`) })
                )}
              </p>
            </Panel>

            {saved && <Notice tone="ok" title={t('done')}>{t('effect')}</Notice>}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-adm-line bg-adm-panel px-5 py-3">
              <p className="text-[12.5px] text-adm-faint">{choice === current ? t('same') : tr('save.footerDelay', { seconds: 15 })}</p>
              <Button write variant={choice === 'ENFORCE' || choice === 'OFF' ? 'danger-solid' : 'primary'} disabled={!current || choice === current} onClick={() => { setSaved(false); setConfirm(true) }}>
                {t('apply', { mode: t(`modes.${choice}.label`) })}
              </Button>
            </div>

            <Panel title={t('counters.title')} description={t('counters.text')}>
              <dl className="grid gap-px overflow-hidden rounded-lg border border-adm-hair bg-adm-hair sm:grid-cols-3">
                {(['wouldBlock', 'blocked', 'registryFailures'] as const).map((k) => (
                  <div key={k} className="bg-adm-panel px-4 py-3.5">
                    <dt className="text-[12px] text-adm-faint">{t(`counters.${k}.label`)}</dt>
                    <dd className="tnum mt-1 font-adm-serif text-[30px] leading-none text-adm-ink">{counter(g[k])}</dd>
                    <p className="mt-1.5 text-[12px] leading-snug text-adm-mute">{t(`counters.${k}.hint`)}</p>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[12.5px] text-adm-faint">{t('counters.scope')}</p>
              <div className="mt-3">
                <Button size="sm" variant="ghost" onClick={q.reload} loading={q.loading}>{tr('refresh')}</Button>
              </div>
            </Panel>
          </div>
        )}
      </AsyncBlock>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('confirm.title', { mode: t(`modes.${choice}.label`) })}
        description={t('confirm.text')}
        confirmLabel={t('confirm.go', { mode: t(`modes.${choice}.label`) })}
        tone={choice === 'ENFORCE' || choice === 'OFF' ? 'danger' : 'primary'}
        reason="required"
        reasonMax={REASON_MAX}
        reasonLabel={tr('save.reason')}
        onConfirm={apply}
      >
        {choice !== 'OBSERVE' && <Notice tone="warn" title={t(`confirm.${choice}.title`)}>{t(`confirm.${choice}.text`)}</Notice>}
        <p className="text-[12.5px] leading-snug text-adm-mute">{t('confirm.scope')}</p>
      </ConfirmDialog>

      <RulesJournal action="PLATFORM_ACCOUNT_GATE_MODE_CHANGED" namespace="admin.gate" refreshKey={journalKey} />
    </div>
  )
}
