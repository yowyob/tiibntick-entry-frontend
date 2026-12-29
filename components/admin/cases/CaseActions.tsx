'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input, Select, Textarea } from '../ui/Field'
import UuidField from '../pickers/UuidField'
import { useToast } from '../ui/Toast'
import type { ActionDef } from './types'

/**
 * Les boutons de décision d'une ligne, et la confirmation (motif, champs) qui suit.
 * Les mêmes actions servent la carte, la fiche et le tableau : on les décrit une fois par page.
 */
export default function CaseActions<T>({ row, actions, onDone }: { row: T; actions: ActionDef<T>[]; onDone: (message: string) => void }) {
  const t = useTranslations('admin.common')
  const toast = useToast()
  const [action, setAction] = useState<ActionDef<T> | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const visible = actions.filter((a) => !a.show || a.show(row))
  if (visible.length === 0) return null

  // La décision « positive » (la première qui n'est pas destructive) est mise en avant.
  const primaryId = visible.find((a) => a.tone !== 'danger')?.id
  const missing = !!action?.fields?.some((f) => f.required && !values[f.name]?.trim())
  const set = (name: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [name]: e.target.value }))

  return (
    <>
      {visible.map((a) => (
        <Button
          write
          key={a.id}
          variant={a.tone === 'danger' ? 'danger' : a.id === primaryId ? 'primary' : 'secondary'}
          onClick={() => {
            setValues(Object.fromEntries((a.fields ?? []).filter((f) => f.initial || (f.type === 'select' && f.options?.length)).map((f) => [f.name, f.initial ? f.initial(row) : f.options![0].value])))
            setAction(a)
          }}
        >
          {a.label}
        </Button>
      ))}
      {action && (
        <ConfirmDialog
          open
          onClose={() => setAction(null)}
          title={action.title ?? action.label}
          description={action.text}
          confirmLabel={action.confirmLabel ?? action.label}
          tone={action.tone === 'danger' ? 'danger' : 'primary'}
          reason={action.reason ?? 'required'}
          reasonMin={action.reasonMin}
          disabled={missing}
          onConfirm={async (reason) => {
            // `onResult?.(await run())` ne lancerait jamais `run` quand `onResult` est absent : on attend d'abord la décision.
            const result = await action.run(row, reason, values)
            action.onResult?.(result)
            toast.success(action.success ?? t('done'))
          }}
          onDone={() => {
            const message = action.success ?? t('done')
            setAction(null)
            onDone(message)
          }}
        >
          {action.fields?.map((f) =>
            f.type === 'uuid' ? (
              <UuidField
                key={f.name}
                label={f.label}
                hint={f.hint}
                value={values[f.name] ?? ''}
                onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))}
                kind={f.picker?.kind}
                scopeValue={f.picker?.scopeValue ?? (f.picker?.scopeField ? values[f.picker.scopeField] : undefined)}
                onPick={(item) => {
                  const fills = f.picker?.fills
                  if (fills) setValues((s) => ({ ...s, ...Object.fromEntries(Object.entries(fills).filter(([, k]) => item.meta?.[k]).map(([field, k]) => [field, item.meta![k]])) }))
                }}
              />
            ) : f.type === 'select' ? (
              <Select key={f.name} label={f.label} hint={f.hint} value={values[f.name] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            ) : f.type === 'textarea' ? (
              <Textarea key={f.name} label={f.label} hint={f.hint} placeholder={f.placeholder} rows={5} value={values[f.name] ?? ''} onChange={set(f.name)} />
            ) : (
              <Input key={f.name} label={f.label} hint={f.hint} type={f.type ?? 'text'} placeholder={f.placeholder} value={values[f.name] ?? ''} onChange={set(f.name)} />
            ),
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
