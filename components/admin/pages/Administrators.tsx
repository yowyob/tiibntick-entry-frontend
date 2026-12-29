'use client'

import UuidField from '../pickers/UuidField'
import { Crown, Plus, ShieldOff } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, errorText, post } from '@/lib/admin/client/api'
import { formatDateTime } from '@/lib/admin/client/format'
import ResourceList from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input } from '../ui/Field'
import { Modal } from '../ui/Dialog'
import { Notice, PageHeader } from '../ui/Layout'
import { Id, JsonView } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const BASE = '/api/v1/admin/platform-admins'

function GrantDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('admin.administrators.grant')
  const c = useTranslations('admin.common')
  const toast = useToast()
  const [userId, setUserId] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId.trim())
  async function submit() {
    setBusy(true)
    setError(undefined)
    try {
      await post(BASE, { targetUserId: userId.trim(), ...(email.trim() ? { targetEmail: email.trim() } : {}) })
      toast.success(t('done'))
      setUserId('')
      setEmail('')
      onClose()
      onDone()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title={t('title')} description={t('text')} footer={<><Button variant="ghost" onClick={onClose}>{c('cancel')}</Button><Button write variant="primary" loading={busy} disabled={!valid} onClick={submit}>{t('submit')}</Button></>}>
      <div className="space-y-4">
        <UuidField data-autofocus label={t('userId')} hint={t('userIdHint')} kind="user" placeholder="00000000-0000-0000-0000-000000000000" value={userId} onChange={setUserId} />
        <Input label={t('email')} hint={t('emailHint')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && <Notice tone="bad">{error}</Notice>}
      </div>
    </Modal>
  )
}

function ForeignTenantDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('admin.administrators.bulk')
  const c = useTranslations('admin.common')
  const toast = useToast()
  const [preview, setPreview] = useState<Record<string, any>>()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function load() {
    setBusy(true)
    setError(undefined)
    try {
      setPreview(await post(`${BASE}/revocations/foreign-tenant/preview`))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  const token = String(preview?.confirmationToken ?? preview?.data?.confirmationToken ?? '')
  async function confirm() {
    setBusy(true)
    setError(undefined)
    try {
      await post(`${BASE}/revocations/foreign-tenant`, { confirmationToken: token, reason: reason.trim() })
      toast.success(t('done'))
      onClose()
      onDone()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title={t('title')} description={t('text')}
      footer={<><Button variant="ghost" onClick={onClose}>{c('cancel')}</Button>{!preview ? <Button write variant="primary" loading={busy} onClick={load}>{t('preview')}</Button> : <Button write variant="danger-solid" loading={busy} disabled={!token || reason.trim().length < 3} onClick={confirm}>{t('confirm')}</Button>}</>}>
      <div className="space-y-4">
        {preview ? (
          <>
            <JsonView value={preview} />
            <Input label={c('reasonRequired')} value={reason} onChange={(e) => setReason(e.target.value)} />
          </>
        ) : (
          <Notice tone="warn">{t('warning')}</Notice>
        )}
        {error && <Notice tone="bad">{error}</Notice>}
      </div>
    </Modal>
  )
}

export default function Administrators() {
  const t = useTranslations('admin.administrators')
  const locale = useLocale()
  const toast = useToast()
  const [grant, setGrant] = useState(false)
  const [bulk, setBulk] = useState(false)
  const [claim, setClaim] = useState(false)
  const [version, setVersion] = useState(0)
  const filters: FilterDef[] = [{ key: 'includeRevoked', label: t('filters.show'), type: 'select', options: [{ value: '', label: t('filters.active') }, { value: 'true', label: t('filters.all') }] }]
  const actions: ActionDef<Row>[] = [
    { id: 'revoke', label: t('actions.revoke'), tone: 'danger', show: (r) => !!r.active && !r.protectedGrant, title: t('actions.revokeTitle'), text: t('actions.revokeText'), confirmLabel: t('actions.revoke'), success: t('actions.revokeDone'), reason: 'required', run: (r, reason) => del(`${BASE}/${r.id}`, { reason }) },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<>
        <Button write variant="ghost" icon={<Crown size={14} />} onClick={() => setClaim(true)}>{t('claim.button')}</Button>
        <Button write variant="secondary" icon={<ShieldOff size={14} />} onClick={() => setBulk(true)}>{t('bulk.button')}</Button>
        <Button write variant="primary" icon={<Plus size={14} />} onClick={() => setGrant(true)}>{t('grant.button')}</Button>
      </>} />
      <ResourceList<Row>
        key={version}
        path={BASE}
        paginate={false}
        filters={filters}
        actions={actions}
        rowKey={(r) => String(r.id)}
        detailTitle={() => t('detail')}
        columns={[
          { key: 'user', header: t('cols.user'), cell: (r) => <Id value={r.userId} full className="break-all" /> },
          { key: 'kind', header: t('cols.kind'), cell: (r) => <Tag tone={r.grantKind === 'SYSTEM_OWNER' ? 'info' : 'neutral'}>{r.grantKind === 'SYSTEM_OWNER' ? t('owner') : t('assigned')}</Tag> },
          { key: 'state', header: t('cols.state'), cell: (r) => <Status value={r.active ? 'ACTIVE' : 'REVOKED'} /> },
          { key: 'by', header: t('cols.grantedBy'), hideBelow: 'lg', cell: (r) => <Id value={r.grantedBy} /> },
          { key: 'at', header: t('cols.grantedAt'), hideBelow: 'md', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.grantedAt, locale)}</span> },
        ]}
      />
      <GrantDialog open={grant} onClose={() => setGrant(false)} onDone={() => setVersion((v) => v + 1)} />
      <ForeignTenantDialog open={bulk} onClose={() => setBulk(false)} onDone={() => setVersion((v) => v + 1)} />
      <ConfirmDialog open={claim} onClose={() => setClaim(false)} title={t('claim.title')} description={t('claim.text')} confirmLabel={t('claim.confirm')} reason="none" onConfirm={() => post(`${BASE}/claim-ownership`)} onDone={() => { toast.success(t('claim.done')); setVersion((v) => v + 1) }} />
    </>
  )
}
