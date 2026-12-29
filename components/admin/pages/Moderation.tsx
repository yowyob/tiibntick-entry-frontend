'use client'

import UuidField from '../pickers/UuidField'
import { MessageSquareText, Star, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, errorText, get, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import EntityDetails from '../EntityDetails'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input } from '../ui/Field'
import { EmptyState, Notice, PageHeader, Panel } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const pick = (r: Row, ...k: string[]) => k.map((x) => r[x]).find((v) => v !== undefined && v !== null)

function Ratings() {
  const t = useTranslations('admin.moderation.ratings')
  const toast = useToast()
  const [id, setId] = useState('')
  const [row, setRow] = useState<Row>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [remove, setRemove] = useState(false)
  async function load() {
    setBusy(true)
    setError(undefined)
    setRow(undefined)
    try {
      setRow(unwrap<Row>(await get(`/api/v1/admin/ratings/${id.trim()}`)))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Panel title={t('title')} description={t('text')} index={0}>
      <div className="flex items-end gap-3">
        <UuidField label={t('id')} kind="rating" value={id} onChange={setId} wrapperClassName="flex-1" onKeyDown={(e) => e.key === 'Enter' && UUID.test(id.trim()) && load()} />
        <Button variant="primary" loading={busy} disabled={!UUID.test(id.trim())} onClick={load} icon={<Star size={14} />}>{t('find')}</Button>
      </div>
      {error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}
      {row && (
        <div className="mt-6 space-y-5 border-t border-adm-hair pt-6">
          <EntityDetails row={row} />
          <div className="flex justify-end"><Button write variant="danger" icon={<Trash2 size={14} />} onClick={() => setRemove(true)}>{t('remove')}</Button></div>
        </div>
      )}
      <ConfirmDialog open={remove} onClose={() => setRemove(false)} title={t('removeTitle')} description={t('removeText')} confirmLabel={t('remove')} tone="danger" reason="required"
        onConfirm={(reason) => del(`/api/v1/admin/ratings/${id.trim()}`, { reason })} onDone={() => { toast.success(t('removed')); setRow(undefined); setId('') }} />
    </Panel>
  )
}

function Chats() {
  const t = useTranslations('admin.moderation.chats')
  const locale = useLocale()
  const toast = useToast()
  const [announcementId, setAnnouncementId] = useState('')
  const [userId, setUserId] = useState('')
  const [reason, setReason] = useState('')
  const [messages, setMessages] = useState<Row[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [target, setTarget] = useState<Row | null>(null)
  const ready = UUID.test(announcementId.trim()) && UUID.test(userId.trim()) && reason.trim().length >= 3

  async function load() {
    setBusy(true)
    setError(undefined)
    try {
      const r = await get(`/api/v1/admin/tnt-go-freelancer/chats/${announcementId.trim()}/${userId.trim()}`, { reason: reason.trim() })
      const d = unwrap<any>(r)
      setMessages(Array.isArray(d) ? d : unwrapList<Row>(d?.messages ?? d))
    } catch (e) {
      setError(errorText(e))
      setMessages(undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title={t('title')} description={t('text')} index={1}>
      <div className="grid gap-4 sm:grid-cols-2">
        <UuidField label={t('announcementId')} kind="announcement" value={announcementId} onChange={setAnnouncementId} />
        <UuidField label={t('userId')} kind="user" value={userId} onChange={setUserId} />
        <Input label={t('reason')} hint={t('reasonHint')} value={reason} onChange={(e) => setReason(e.target.value)} wrapperClassName="sm:col-span-2" />
      </div>
      <div className="mt-5 flex justify-end"><Button variant="primary" loading={busy} disabled={!ready} onClick={load} icon={<MessageSquareText size={14} />}>{t('read')}</Button></div>
      {error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}
      {messages && (
        <div className="mt-6 border-t border-adm-hair pt-2">
          {messages.length === 0 ? (
            <EmptyState title={t('emptyTitle')}>{t('emptyText')}</EmptyState>
          ) : (
            <ul className="divide-y divide-adm-hair">
              {messages.map((m, i) => (
                <li key={String(m.id ?? i)} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-3 text-[12.5px] text-adm-faint"><Id value={pick(m, 'senderId', 'sender_id', 'authorId', 'userId')} /><span>{formatDateTime(pick(m, 'createdAt', 'created_at', 'sentAt'), locale)}</span></p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[14px] text-adm-ink">{String(pick(m, 'text', 'content', 'message', 'body') ?? '—')}</p>
                  </div>
                  {m.id && <Button write size="sm" variant="ghost" className="shrink-0 text-adm-bad hover:text-adm-bad" icon={<Trash2 size={13} />} onClick={() => setTarget(m)}>{t('remove')}</Button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {target && (
        <ConfirmDialog open onClose={() => setTarget(null)} title={t('removeTitle')} description={t('removeText')} confirmLabel={t('remove')} tone="danger" reason="required"
          onConfirm={(r) => del(`/api/v1/admin/tnt-go-freelancer/chat-messages/${target.id}`, { reason: r })} onDone={() => { toast.success(t('removed')); setTarget(null); load() }} />
      )}
    </Panel>
  )
}

export default function Moderation() {
  const t = useTranslations('admin.moderation')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Notice tone="info">{t('audited')}</Notice>
        <Notice tone="info">{t('noListNote')}</Notice>
        <Ratings />
        <Chats />
      </div>
    </>
  )
}
