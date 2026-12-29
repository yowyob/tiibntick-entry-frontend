'use client'

import clsx from 'clsx'
import { MessageSquareText, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, get, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input } from '../ui/Field'
import { EmptyState, Notice } from '../ui/Layout'
import { ErrorState, SkeletonLines } from '../ui/States'
import { useToast } from '../ui/Toast'
import UserName from './UserName'

type Row = Record<string, any>

/**
 * Les messages d'une conversation. Chaque lecture est journalisée par le Core : rien n'est lu sans un motif et un
 * clic, et un retrait met à jour l'écran sans relire la conversation.
 */
export default function ConversationReader({ conversationId, highlight, onRemoved }: { conversationId: string; highlight?: string; onRemoved?: () => void }) {
  const t = useTranslations('admin.chat.reader')
  const locale = useLocale()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [messages, setMessages] = useState<Row[]>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error>()
  const [target, setTarget] = useState<Row | null>(null)
  const ready = reason.trim().length >= 3

  async function read() {
    if (!ready) return
    setLoading(true)
    setError(undefined)
    try {
      setMessages(unwrapList<Row>(await get(`/api/v1/admin/chat/conversations/${conversationId}/messages`, { reason: reason.trim() })))
    } catch (err) {
      setError(err as Error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="space-y-4">
      <h3 className="text-[14.5px] font-semibold">{t('title')}</h3>
      {!messages && (
        <>
          <Notice tone="info">{t('audited')}</Notice>
          <div className="flex items-end gap-3">
            <Input label={t('reason')} hint={t('reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void read()} wrapperClassName="flex-1" />
            <Button variant="primary" className="mb-[22px]" loading={loading} disabled={!ready} onClick={() => void read()} icon={<MessageSquareText size={14} />}>
              {t('read')}
            </Button>
          </div>
        </>
      )}
      {error && <ErrorState error={error} onRetry={() => void read()} retrying={loading} />}
      {loading && !messages && <SkeletonLines />}
      {messages &&
        (messages.length === 0 ? (
          <EmptyState title={t('emptyTitle')}>{t('emptyText')}</EmptyState>
        ) : (
          <ol className="space-y-2">
            {messages.map((m) => (
              <li key={String(m.id)} className={clsx('rounded-xl border px-4 py-3', String(m.id) === highlight ? 'border-adm-accent/60 bg-adm-accent/[0.05]' : 'border-adm-line')}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-adm-faint">
                  <span className="font-medium text-adm-mute">
                    <UserName id={m.senderUserId} />
                  </span>
                  {m.senderRole && <span>{t.has(`roles.${m.senderRole}`) ? t(`roles.${m.senderRole}`) : m.senderRole}</span>}
                  <span>{formatDateTime(m.createdAt, locale)}</span>
                  {String(m.id) === highlight && <span className="font-medium text-adm-accent">{t('reported')}</span>}
                  {!m.removed && (
                    <Button write size="sm" variant="ghost" className="ml-auto text-adm-bad hover:text-adm-bad" icon={<Trash2 size={13} />} onClick={() => setTarget(m)}>
                      {t('remove')}
                    </Button>
                  )}
                </div>
                <p className={clsx('mt-1 whitespace-pre-wrap break-words text-[14px]', m.removed ? 'italic text-adm-faint' : 'text-adm-ink')}>
                  {m.removed ? t('removedText') : m.content || (m.kind === 'ATTACHMENT' ? t('attachment') : '—')}
                </p>
              </li>
            ))}
          </ol>
        ))}
      {target && (
        <ConfirmDialog
          open
          onClose={() => setTarget(null)}
          title={t('removeTitle')}
          description={t('removeText')}
          confirmLabel={t('remove')}
          tone="danger"
          reason="required"
          onConfirm={(why) => del(`/api/v1/admin/chat/messages/${target.id}`, { reason: why })}
          onDone={() => {
            toast.success(t('removed'))
            setMessages((all) => all?.map((m) => (m.id === target.id ? { ...m, removed: true } : m)))
            setTarget(null)
            onRemoved?.()
          }}
        />
      )}
    </section>
  )
}
