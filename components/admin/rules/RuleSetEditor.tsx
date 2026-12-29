'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { get, put, unwrap } from '@/lib/admin/client/api'
import { useQuery } from '@/lib/admin/client/use-query'
import { REASON_MAX, changes, toBody, toDraft, validateRules } from '@/lib/admin/rules'
import type { CrossCheck, RuleField, RuleProblem } from '@/lib/admin/rules'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input, Select } from '../ui/Field'
import { Notice, Panel } from '../ui/Layout'
import { AsyncBlock, SkeletonForm } from '../ui/States'
import { useToast } from '../ui/Toast'
import RulesJournal from './RulesJournal'

type Row = Record<string, any>

export type RuleGroup = { id: string; fields: string[] }

/**
 * Un jeu de règles réglables : lecture (squelette, erreur avec Réessayer), champs groupés, puis confirmation avec motif
 * obligatoire avant l'écriture. Les saisies restent dans le formulaire quand le Core refuse ; rien n'est renvoyé tout seul.
 */
export default function RuleSetEditor({
  path,
  namespace,
  fields,
  groups,
  cross,
  journalAction,
  effectSeconds,
  before,
  after,
}: {
  /** Route du Core (GET et PUT). */
  path: string
  /** Textes : <namespace>.groups.<id>.*, .fields.<champ>.*, .save.*, .effect */
  namespace: string
  fields: RuleField[]
  groups: RuleGroup[]
  cross?: CrossCheck
  journalAction: string
  /** Délai d'effet annoncé après l'enregistrement (cache court du Core). */
  effectSeconds: number
  before?: ReactNode
  after?: ReactNode
}) {
  const t = useTranslations(namespace)
  const tr = useTranslations('admin.rules')
  const toast = useToast()
  const q = useQuery(async () => unwrap<Row>(await get(path)), [path])
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)
  const [journalKey, setJournalKey] = useState(0)

  useEffect(() => {
    if (q.data) setDraft(toDraft(fields, q.data))
  }, [q.data, fields])

  // Avant que le formulaire ne reçoive les valeurs du Core, rien n'est à reprocher à des champs encore vides.
  const ready = Object.keys(draft).length > 0
  const problems = useMemo(() => (ready ? validateRules(fields, draft, cross) : {}), [ready, fields, draft, cross])
  const diff = useMemo(() => changes(fields, q.data, draft), [fields, q.data, draft])
  const text = (p: RuleProblem) => tr(`errors.${p.code}`, p.params)
  const fieldOf = (key: string) => fields.find((f) => f.key === key)!

  async function save(reason: string) {
    await put(path, { ...toBody(fields, draft), reason })
    toast.success(t('save.done'))
    setSaved(true)
    setJournalKey((k) => k + 1)
    q.reload()
  }

  return (
    <div className="space-y-6">
      {before}
      <AsyncBlock query={q} skeleton={<SkeletonForm fields={fields.length} />}>
          {(data) => (
            <div className="space-y-6">
              {groups.map((g, gi) => (
                <Panel key={g.id} index={gi} title={t(`groups.${g.id}.title`)} description={t(`groups.${g.id}.text`)}>
                  <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                    {g.fields.map((key) => {
                      const f = fieldOf(key)
                      const p = problems[key]
                      const hint = t(`fields.${key}.hint`, f.type === 'select' ? {} : { min: f.min, max: f.max })
                      if (f.type === 'select') {
                        // La valeur en vigueur reste proposée même si elle n'est pas dans la liste usuelle.
                        const options = Array.from(new Set([...f.options, String(data[key] ?? '')].filter(Boolean)))
                        return (
                          <Select key={key} label={t(`fields.${key}.label`)} hint={hint} error={p && text(p)} value={draft[key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}>
                            {options.map((o) => (
                              <option key={o} value={o}>
                                {f.boolean ? t(`fields.${key}.options.${o}`) : o}
                              </option>
                            ))}
                          </Select>
                        )
                      }
                      return (
                        <Input
                          key={key}
                          type="text"
                          inputMode={f.type === 'int' ? 'numeric' : 'decimal'}
                          label={t(`fields.${key}.label`)}
                          hint={hint}
                          error={p && text(p)}
                          value={draft[key] ?? ''}
                          onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                          className="tnum"
                        />
                      )
                    })}
                  </div>
                </Panel>
              ))}

              {saved && (
                <Notice tone="ok" title={t('save.done')}>
                  {t('effect', { seconds: effectSeconds })}
                </Notice>
              )}

              <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-adm-line bg-adm-panel/95 px-5 py-3 shadow-[0_8px_24px_-12px_rgba(20,19,15,0.25)] backdrop-blur">
                <p className="text-[12.5px] text-adm-faint">{tr('save.footerDelay', { seconds: effectSeconds })}</p>
                <div className="flex gap-2">
                  <Button variant="ghost" disabled={diff.length === 0} onClick={() => { setDraft(toDraft(fields, data)); setSaved(false) }}>
                    {tr('save.reset')}
                  </Button>
                  <Button write variant="primary" disabled={diff.length === 0 || Object.keys(problems).length > 0} onClick={() => { setSaved(false); setConfirm(true) }}>
                    {tr('save.review')}
                  </Button>
                </div>
              </div>
            </div>
          )}
      </AsyncBlock>

      {after}

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('save.title')}
        description={t('save.text')}
        confirmLabel={tr('save.confirm')}
        reason="required"
        reasonMax={REASON_MAX}
        reasonLabel={tr('save.reason')}
        onConfirm={save}
      >
        <ul className="space-y-1.5 rounded-lg border border-adm-hair bg-adm-sunken/60 px-4 py-3 text-[13.5px]">
          {diff.map((d) => (
            <li key={d.key} className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-adm-mute">{t(`fields.${d.key}.label`)} :</span>
              <span className="tnum">{d.before}</span>
              <span className="text-adm-faint" aria-hidden>→</span>
              <span className="tnum font-medium text-adm-ink">{d.after}</span>
            </li>
          ))}
        </ul>
      </ConfirmDialog>

      <RulesJournal action={journalAction} namespace={namespace} refreshKey={journalKey} />
    </div>
  )
}
