'use client'

import clsx from 'clsx'
import { ListTree } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { Field } from '../ui/Field'
import PickerPopover from './PickerPopover'
import { PICKERS } from './registry'
import type { PickerItem, PickerKind } from './types'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  value: string
  onChange: (value: string) => void
  /** Ce que le bouton de droite charge. Sans lui, le champ reste un champ d'identifiant ordinaire. */
  kind?: PickerKind
  /** Valeur du champ « parent » (l'agence d'un livreur, la personne évaluée d'une note). */
  scopeValue?: string
  /** Appelé quand on choisit dans la liste (pour remplir d'autres champs). */
  onPick?: (item: PickerItem) => void
  wrapperClassName?: string
}

/**
 * Champ d'identifiant (UUID) : on peut le saisir, le coller, ou cliquer le bouton à l'extrémité droite pour charger la liste
 * de ce qui existe et le choisir ; en survolant une proposition, ses informations s'affichent pour la reconnaître.
 */
export default function UuidField({ label, hint, error, value, onChange, kind, scopeValue, onPick, wrapperClassName, className, id, placeholder = 'UUID', ...rest }: Props) {
  const t = useTranslations('admin.picker')
  const auto = useId()
  const fid = id ?? auto
  const wrap = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const def = kind ? PICKERS[kind] : undefined

  return (
    <Field label={label} hint={hint} error={error} className={wrapperClassName} htmlFor={fid}>
      <div ref={wrap} className="relative">
        <input
          id={fid}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={!!error}
          spellCheck={false}
          autoComplete="off"
          className={clsx(
            'h-9 w-full rounded-lg border border-adm-line bg-adm-panel font-adm-mono text-[12.5px] text-adm-ink placeholder:text-adm-faint',
            'transition-[border-color,box-shadow] duration-150 hover:border-adm-faint/60 focus:border-adm-ink/50 focus:outline-none focus:ring-4 focus:ring-adm-ink/5 disabled:bg-adm-sunken disabled:text-adm-faint',
            def ? 'pl-3 pr-11' : 'px-3',
            error && 'border-adm-bad/60',
            className,
          )}
          {...rest}
        />
        {def && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={t('load', { kind: t(`kinds.${def.label}`).toLowerCase() })}
            title={t('load', { kind: t(`kinds.${def.label}`).toLowerCase() })}
            className={clsx(
              'absolute right-1 top-1 inline-flex h-7 w-8 items-center justify-center rounded-md border border-transparent text-adm-mute transition-colors',
              'hover:border-adm-line hover:bg-adm-sunken hover:text-adm-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-adm-ink/20',
              open && 'border-adm-line bg-adm-sunken text-adm-ink',
              kind === 'noList' && 'opacity-60',
            )}
          >
            <ListTree size={15} />
          </button>
        )}
      </div>
      {open && wrap.current && kind && (
        <PickerPopover
          anchor={wrap.current}
          kind={kind}
          scopeValue={scopeValue}
          onClose={() => setOpen(false)}
          onSelect={(item) => {
            onChange(item.id)
            onPick?.(item)
            setOpen(false)
            wrap.current?.querySelector('input')?.focus()
          }}
        />
      )}
    </Field>
  )
}
