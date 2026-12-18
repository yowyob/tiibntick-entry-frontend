'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { formatDateTime } from '@/lib/admin/client/format'
import { DescriptionList } from './ui/Layout'
import { Id, JsonView } from './ui/Misc'
import { Status } from './ui/Status'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const STATUSY = /(^|_)(status|state|approvalstatus|operatingstatus)$/i

function prettify(key: string): string {
  const s = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Affiche une valeur de réponse du Core selon sa nature : identifiant, date, booléen, statut, objet. */
export function FieldValue({ name, value }: { name: string; value: unknown }) {
  const locale = useLocale()
  const t = useTranslations('admin.common')
  if (value === null || value === undefined || value === '') return <span className="text-adm-faint">—</span>
  if (typeof value === 'boolean') return <span>{value ? t('yes') : t('no')}</span>
  if (typeof value === 'number') return <span className="tnum">{value}</span>
  if (typeof value === 'string') {
    if (UUID.test(value)) return <Id value={value} full className="break-all" />
    if (ISO.test(value)) return <span>{formatDateTime(value, locale)}</span>
    if (/^\s*[\[{]/.test(value)) {
      try {
        return <JsonView value={JSON.parse(value)} className="max-h-48" />
      } catch {
        /* texte ordinaire */
      }
    }
    if (STATUSY.test(name) && /^[A-Z_]+$/.test(value)) return <Status value={value} />
    return <span className="whitespace-pre-wrap">{value}</span>
  }
  return <JsonView value={value} className="max-h-48" />
}

/** Fiche générique : tous les champs de la ligne, avec un libellé traduit quand il existe. */
export default function EntityDetails({ row, hide = [] }: { row: Record<string, unknown>; hide?: string[] }) {
  const t = useTranslations('admin.fields')
  const c = useTranslations('admin.common')
  const [raw, setRaw] = useState(false)
  const entries = Object.entries(row).filter(([k]) => !hide.includes(k))
  return (
    <div className="space-y-5">
      <DescriptionList items={entries.map(([k, v]) => ({ label: t.has(k) ? t(k) : prettify(k), value: <FieldValue name={k} value={v} /> }))} />
      <button type="button" onClick={() => setRaw((v) => !v)} className="text-[12.5px] font-medium text-adm-faint underline-offset-4 hover:text-adm-ink hover:underline">
        {raw ? c('hideRaw') : c('showRaw')}
      </button>
      {raw && <JsonView value={row} />}
    </div>
  )
}
