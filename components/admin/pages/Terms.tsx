'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { get, put, unwrap } from '@/lib/admin/client/api'
import { useQuery } from '@/lib/admin/client/use-query'
import { REASON_MAX } from '@/lib/admin/rules'
import { termsVersionProblem } from '@/lib/admin/terms'
import RulesJournal from '../rules/RulesJournal'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input } from '../ui/Field'
import { Notice, PageHeader, Panel, Stat, StatRow } from '../ui/Layout'
import { AsyncBlock, SkeletonForm } from '../ui/States'
import { useToast } from '../ui/Toast'

type View = { currentVersion?: string | null; acceptedCurrent?: number; people?: number }

/**
 * Conditions d'utilisation : la version que chaque personne doit avoir acceptée avant une action sensible (publier une annonce,
 * créer un besoin de livraison, retirer ou remettre un colis…). Publier une nouvelle version la demande de nouveau à tout le
 * monde ; la vider ne demande plus rien. Le motif est obligatoire et la décision s'inscrit au journal immuable.
 */
export default function Terms() {
  const t = useTranslations('admin.terms')
  const tr = useTranslations('admin.rules')
  const toast = useToast()
  const q = useQuery(async () => unwrap<View>(await get('/api/v1/admin/terms')), [])
  const [version, setVersion] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [journalKey, setJournalKey] = useState(0)

  useEffect(() => {
    if (q.data) setVersion(q.data.currentVersion ?? '')
  }, [q.data])

  const problem = termsVersionProblem(version)

  async function save(reason: string) {
    await put('/api/v1/admin/terms', { version: version.trim(), reason })
    toast.success(version.trim() ? t('published') : t('cleared'))
    setJournalKey((k) => k + 1)
    q.reload()
  }

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Notice tone="info" title={t('howTitle')}>{t('how')}</Notice>
        <AsyncBlock query={q} skeleton={<SkeletonForm fields={1} />}>
          {(data) => {
            const changed = version.trim() !== (data.currentVersion ?? '')
            const people = data.people ?? 0
            const accepted = data.acceptedCurrent ?? 0
            return (
              <div className="space-y-6">
                <StatRow>
                  <Stat label={t('current')} value={data.currentVersion || t('none')} />
                  <Stat label={t('accepted')} value={data.currentVersion ? `${accepted} / ${people}` : '—'} hint={t('acceptedHint')} />
                </StatRow>
                <Panel title={t('publishTitle')} description={t('publishText')}>
                  <div className="max-w-sm">
                    <Input
                      label={t('version')}
                      hint={t('versionHint')}
                      error={problem ? t(`errors.${problem}`) : undefined}
                      value={version}
                      maxLength={16}
                      onChange={(e) => setVersion(e.target.value)}
                    />
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button write variant="primary" disabled={!changed || Boolean(problem)} onClick={() => setConfirm(true)}>
                      {tr('save.review')}
                    </Button>
                  </div>
                </Panel>
              </div>
            )
          }}
        </AsyncBlock>
        <ConfirmDialog
          open={confirm}
          onClose={() => setConfirm(false)}
          title={version.trim() ? t('confirmPublish') : t('confirmClear')}
          description={version.trim() ? t('confirmPublishText', { version: version.trim() }) : t('confirmClearText')}
          confirmLabel={tr('save.confirm')}
          reason="required"
          reasonMax={REASON_MAX}
          reasonLabel={tr('save.reason')}
          onConfirm={save}
        />
        <RulesJournal
          action="PLATFORM_TERMS_VERSION_CHANGED"
          namespace="admin.terms"
          refreshKey={journalKey}
          summarize={(d) => {
            const before = (d?.before as string | undefined) || t('none')
            const after = (d?.after as string | undefined) || t('none')
            return <span className="tnum">{before} → <span className="font-medium">{after}</span></span>
          }}
        />
      </div>
    </>
  )
}
