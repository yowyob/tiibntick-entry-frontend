'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import Button from '@/components/admin/ui/Button'
import { Textarea } from '@/components/admin/ui/Field'
import { Modal } from '@/components/admin/ui/Dialog'

const MAX = 2000

/** Écrire au support : la seule action que le Core laisse à une personne suspendue ou bannie. */
export default function SupportMessageDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('admin.account.support')
  const tc = useTranslations('admin.common')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  function close() {
    setSent(false)
    setError('')
    onClose()
  }

  async function send() {
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/admin/account/support-message', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: body.trim() }),
      })
      if (res.ok) {
        setSent(true)
        setBody('')
      } else {
        // 409 : plus de cinq messages dans l'heure ; 401 : le laissez-passer ou la session a expiré. Le texte reste dans la fenêtre.
        setError(res.status === 409 ? t('tooMany') : res.status === 401 ? t('expired') : t('error'))
      }
    } catch {
      setError(t('error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      size="sm"
      title={t('title')}
      description={t('intro')}
      footer={
        <>
          <Button variant="ghost" onClick={close}>{tc('close')}</Button>
          {!sent && <Button variant="primary" loading={busy} disabled={!body.trim()} onClick={send}>{t('send')}</Button>}
        </>
      }
    >
      {sent ? (
        <p role="status" className="text-[13.5px] text-adm-ink">{t('sent')}</p>
      ) : (
        <Textarea label={t('label')} hint={t('hint', { max: MAX })} error={error || undefined} rows={5} maxLength={MAX} value={body} onChange={(e) => setBody(e.target.value)} data-autofocus />
      )}
    </Modal>
  )
}
