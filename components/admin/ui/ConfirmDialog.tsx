'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { errorText } from '@/lib/admin/client/api'
import Button from './Button'
import { Textarea } from './Field'
import { Modal } from './Dialog'
import { Notice } from './Layout'

/**
 * Confirmation d'une décision d'administrateur. La spécification exige un motif pour tout ce qui change un état
 * (il est écrit au journal immuable) : `reason="required"` bloque la validation tant qu'il est vide.
 */
export default function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  reason = 'none',
  reasonLabel,
  disabled,
  children,
  onConfirm,
  onDone,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  confirmLabel: string
  tone?: 'primary' | 'danger'
  reason?: 'none' | 'optional' | 'required'
  reasonLabel?: string
  disabled?: boolean
  children?: ReactNode
  onConfirm: (reason: string) => Promise<unknown>
  onDone?: () => void
}) {
  const t = useTranslations('admin.common')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (open) {
      setText('')
      setError(undefined)
      setBusy(false)
    }
  }, [open])

  const missing = !!disabled || (reason === 'required' && text.trim().length < 3)

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (missing || busy) return
    setBusy(true)
    setError(undefined)
    try {
      await onConfirm(text.trim())
      onClose()
      onDone?.()
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      description={description}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('cancel')}
          </Button>
          <Button variant={tone === 'danger' ? 'danger-solid' : 'primary'} loading={busy} disabled={missing} onClick={() => submit()}>
            {error ? t('retry') : confirmLabel}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {children}
        {reason !== 'none' && (
          <Textarea
            data-autofocus
            label={reasonLabel ?? (reason === 'required' ? t('reasonRequired') : t('reasonOptional'))}
            hint={reason === 'required' ? t('reasonHint') : undefined}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1000}
          />
        )}
        {error && <Notice tone="bad" title={t('refused')}>{error}</Notice>}
        <p aria-live="polite" className={busy ? 'text-[12.5px] text-adm-faint' : 'sr-only'}>{busy ? t('sending') : ''}</p>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
