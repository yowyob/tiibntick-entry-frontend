'use client'

import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useToast } from './ui/Toast'
import Button from './ui/Button'
import ConfirmDialog from './ui/ConfirmDialog'
import { Input, Select, Textarea } from './ui/Field'
import { Panel } from './ui/Layout'
import { Outcome } from './ui/States'
import UuidField from './pickers/UuidField'
import type { PickerBinding } from './pickers/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type IdField = {
  name: string
  label: string
  kind?: 'text' | 'uuid' | 'number' | 'select' | 'textarea'
  options?: { value: string; label: string }[]
  required?: boolean
  hint?: string
  placeholder?: string
  initial?: string
  /** Ce que le bouton de droite du champ d'identifiant charge (liste des éléments existants). */
  picker?: PickerBinding
}

export type IdAction = {
  id: string
  title: string
  text: string
  /** Libellé du bouton de confirmation (par défaut le titre). */
  confirmLabel?: string
  tone?: 'primary' | 'danger'
  reason?: 'none' | 'optional' | 'required'
  fields: IdField[]
  success: string
  run: (values: Record<string, string>, reason: string) => Promise<unknown>
  /** Résultat à afficher après l'appel (par exemple la réponse brute). */
  onResult?: (result: unknown) => void
}

function valid(f: IdField, v: string | undefined): boolean {
  const s = (v ?? '').trim()
  if (!s) return !f.required
  if (f.kind === 'uuid') return UUID.test(s)
  if (f.kind === 'number') return Number.isFinite(Number(s))
  return true
}

/**
 * Actions d'administration qui se font à partir d'un identifiant (le Core n'expose pas de liste pour elles) :
 * une carte par action, une confirmation avec les champs nécessaires, et le motif quand la spécification l'exige.
 */
export default function IdActions({ actions, columns = 2 }: { actions: IdAction[]; columns?: 1 | 2 | 3 }) {
  const c = useTranslations('admin.common')
  const toast = useToast()
  const [current, setCurrent] = useState<IdAction | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [outcome, setOutcome] = useState<{ message: string; subject: string }>()

  function open(a: IdAction) {
    setValues(Object.fromEntries(a.fields.map((f) => [f.name, f.initial ?? ''])))
    setCurrent(a)
  }
  const bad = !!current && current.fields.some((f) => !valid(f, values[f.name]))
  const set = (name: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [name]: e.target.value }))

  return (
    <>
      {outcome && (
        <div className="mb-4">
          <Outcome title={outcome.message} onClose={() => setOutcome(undefined)}>
            {outcome.subject}
          </Outcome>
        </div>
      )}
      <div className={columns === 1 ? 'grid gap-4' : columns === 3 ? 'grid gap-4 md:grid-cols-2 xl:grid-cols-3' : 'grid gap-4 md:grid-cols-2'}>
        {actions.map((a, i) => (
          <Panel key={a.id} index={i} title={a.title} description={a.text}>
            <div className="flex justify-end">
              <Button write size="sm" variant={a.tone === 'danger' ? 'danger' : 'secondary'} icon={<ArrowRight size={13} />} onClick={() => open(a)}>
                {c('open')}
              </Button>
            </div>
          </Panel>
        ))}
      </div>
      {current && (
        <ConfirmDialog
          open
          onClose={() => setCurrent(null)}
          title={current.title}
          description={current.text}
          confirmLabel={current.confirmLabel ?? current.title}
          tone={current.tone}
          reason={current.reason ?? 'none'}
          disabled={bad}
          onConfirm={async (reason) => {
            const out = await current.run(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])), reason)
            current.onResult?.(out)
          }}
          onDone={() => {
            const target = current.fields.map((f) => f.kind === 'uuid' && f.name !== 'tenantId' && values[f.name]).find(Boolean)
            toast.success(current.success)
            setOutcome({ message: current.success, subject: target ? `${current.title} · ${target}` : current.title })
          }}
        >
          {current.fields.map((f) => {
            const err = values[f.name] && !valid(f, values[f.name]) ? (f.kind === 'uuid' ? c('invalidUuid') : c('invalidNumber')) : undefined
            const common = { label: f.label, hint: f.hint, value: values[f.name] ?? '', onChange: set(f.name), error: err }
            if (f.kind === 'select')
              return (
                <Select key={f.name} {...common}>
                  {!f.required && <option value="" />}
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              )
            if (f.kind === 'textarea') return <Textarea key={f.name} {...common} rows={4} placeholder={f.placeholder} />
            if (f.kind === 'uuid')
              return (
                <UuidField
                  key={f.name}
                  label={f.label}
                  hint={f.hint}
                  error={err}
                  value={values[f.name] ?? ''}
                  onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))}
                  kind={f.picker?.kind}
                  scopeValue={f.picker?.scopeValue ?? (f.picker?.scopeField ? values[f.picker.scopeField] : undefined)}
                  onPick={(item) => {
                    const fills = f.picker?.fills
                    if (!fills) return
                    setValues((s) => ({ ...s, ...Object.fromEntries(Object.entries(fills).filter(([, k]) => item.meta?.[k]).map(([field, k]) => [field, item.meta![k]])) }))
                  }}
                />
              )
            return <Input key={f.name} {...common} type={f.kind === 'number' ? 'number' : 'text'} placeholder={f.placeholder} />
          })}
        </ConfirmDialog>
      )}
    </>
  )
}
