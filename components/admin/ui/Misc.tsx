'use client'

import clsx from 'clsx'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { shortId } from '@/lib/admin/client/format'

/** Identifiant en police mono, abrégé, copiable d'un clic (la valeur complète est dans l'info-bulle). */
export function Id({ value, full, className }: { value: unknown; full?: boolean; className?: string }) {
  const t = useTranslations('admin.common')
  const [done, setDone] = useState(false)
  const text = String(value ?? '')
  if (!text) return <span className="text-adm-faint">—</span>
  return (
    <button
      type="button"
      title={text}
      aria-label={t('copy')}
      onClick={(e) => {
        e.stopPropagation()
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true)
          setTimeout(() => setDone(false), 1400)
        })
      }}
      className={clsx('group inline-flex items-center gap-1.5 font-adm-mono text-[12px] text-adm-mute transition-colors hover:text-adm-ink', className)}
    >
      {full ? text : shortId(text)}
      {done ? <Check size={11} className="text-adm-ok" /> : <Copy size={11} className="opacity-0 transition-opacity group-hover:opacity-70" />}
    </button>
  )
}

/** JSON mis en forme, lisible, pour le détail d'une entrée de journal ou une réponse brute. */
export function JsonView({ value, className }: { value: unknown; className?: string }) {
  let text: string
  try {
    text = typeof value === 'string' ? JSON.stringify(JSON.parse(value), null, 2) : JSON.stringify(value, null, 2)
  } catch {
    text = String(value)
  }
  return <pre className={clsx('max-h-[420px] overflow-auto rounded-lg border border-adm-hair bg-adm-sunken/70 p-4 font-adm-mono text-[12px] leading-relaxed text-adm-ink', className)}>{text}</pre>
}

/** Valeur secrète affichée une seule fois (clé d'API émise) : copiable, avec un rappel clair. */
export function SecretReveal({ value }: { value: string }) {
  const t = useTranslations('admin.common')
  const [done, setDone] = useState(false)
  return (
    <div className="rounded-lg border border-adm-ink/15 bg-adm-sunken/70 p-3">
      <code className="block break-all font-adm-mono text-[12.5px] leading-relaxed text-adm-ink">{value}</code>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1800) })}
        className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-adm-ink hover:text-adm-accent"
      >
        {done ? <Check size={13} className="text-adm-ok" /> : <Copy size={13} />}
        {done ? t('copied') : t('copy')}
      </button>
    </div>
  )
}
