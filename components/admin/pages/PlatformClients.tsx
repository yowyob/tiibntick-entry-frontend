'use client'

import { AsyncBlock, SkeletonLines } from '../ui/States'
import { KeyRound, Plus, RefreshCw } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { errorText, get, patch, post, put, unwrap, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, localToIso } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import ResourceList, { useStatusOptions } from '../ResourceList'
import type { FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import DataTable from '../ui/DataTable'
import { Modal } from '../ui/Dialog'
import { Input, Select, Textarea } from '../ui/Field'
import { Notice, PageHeader } from '../ui/Layout'
import { Id, SecretReveal } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const BASE = '/api/v1/admin/platform-clients'
const STATUSES = ['ACTIVE', 'SUSPENDED', 'DECOMMISSIONED']

function CreateDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('admin.platformClients.create')
  const c = useTranslations('admin.common')
  const toast = useToast()
  const [v, setV] = useState({ name: '', platformCode: '', environment: 'DEV', description: '', contactEmail: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }))
  async function submit() {
    setBusy(true)
    setError(undefined)
    try {
      await post(BASE, { ...v, description: v.description || undefined, contactEmail: v.contactEmail || undefined })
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
    <Modal open={open} onClose={onClose} title={t('title')} description={t('text')} footer={<><Button variant="ghost" onClick={onClose}>{c('cancel')}</Button><Button write variant="primary" loading={busy} disabled={!v.name.trim() || !v.platformCode.trim()} onClick={submit}>{t('submit')}</Button></>}>
      <div className="space-y-4">
        <Input data-autofocus label={t('name')} value={v.name} onChange={set('name')} />
        <div className="grid grid-cols-2 gap-4">
          <Input label={t('platformCode')} hint={t('platformCodeHint')} mono value={v.platformCode} onChange={set('platformCode')} />
          <Select label={t('environment')} value={v.environment} onChange={set('environment')}>
            {['DEV', 'STAGING', 'PROD'].map((e) => <option key={e}>{e}</option>)}
          </Select>
        </div>
        <Input label={t('contactEmail')} type="email" value={v.contactEmail} onChange={set('contactEmail')} />
        <Textarea label={t('descriptionLabel')} value={v.description} onChange={set('description')} />
        {error && <Notice tone="bad">{error}</Notice>}
      </div>
    </Modal>
  )
}

function Keys({ client }: { client: Row }) {
  const t = useTranslations('admin.platformClients.keys')
  const locale = useLocale()
  const toast = useToast()
  const q = useQuery(async () => unwrapList<Row>(await get(`${BASE}/${client.id}/api-keys`)), [client.id])
  const [issue, setIssue] = useState(false)
  const [expires, setExpires] = useState('')
  const [rotate, setRotate] = useState<Row | null>(null)
  const [grace, setGrace] = useState('24')
  const [revoke, setRevoke] = useState<Row | null>(null)
  const [secret, setSecret] = useState<{ prefix?: string; value: string }>()

  const keyOf = (r: unknown): { prefix?: string; value: string } | undefined => {
    const d = unwrap<Row>(r)
    return d?.plaintextSecret ? { prefix: d.prefix, value: String(d.plaintextSecret) } : undefined
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-[13.5px] text-adm-mute">{t('text')}</p>
        <Button write size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => setIssue(true)}>{t('issue')}</Button>
      </div>
      <div className="overflow-hidden rounded-xl border border-adm-line">
        <DataTable<Row>
          rows={q.data}
          loading={q.loading}
          error={q.error}
          onRetry={q.reload}
          rowKey={(r) => String(r.id)}
          skeletonRows={3}
          columns={[
            { key: 'prefix', header: t('cols.prefix'), cell: (r) => <span className="font-adm-mono text-[12.5px]">{r.prefix}…</span> },
            { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
            { key: 'used', header: t('cols.lastUsed'), cell: (r) => <span className="text-adm-mute">{formatDateTime(r.lastUsedAt, locale)}</span> },
            { key: 'exp', header: t('cols.expires'), cell: (r) => <span className="text-adm-mute">{r.expiresAt ? formatDateTime(r.expiresAt, locale) : t('never')}</span> },
            {
              key: 'act',
              header: '',
              align: 'right',
              cell: (r) =>
                ['ACTIVE', 'ROTATING'].includes(r.status) ? (
                  <span className="inline-flex gap-1 whitespace-nowrap">
                    <Button write size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={() => setRotate(r)}>{t('rotate')}</Button>
                    <Button write size="sm" variant="ghost" className="text-adm-bad hover:text-adm-bad" onClick={() => setRevoke(r)}>{t('revoke')}</Button>
                  </span>
                ) : null,
            },
          ]}
        />
      </div>

      <ConfirmDialog open={issue} onClose={() => setIssue(false)} title={t('issueTitle')} description={t('issueText')} confirmLabel={t('issue')} reason="none"
        onConfirm={async () => { const r = await post(`${BASE}/${client.id}/api-keys`, { expiresAt: localToIso(expires) }); setSecret(keyOf(r)) }} onDone={() => { q.reload(); setExpires('') }}>
        <Input label={t('expiresLabel')} hint={t('expiresHint')} type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />
      </ConfirmDialog>
      {rotate && (
        <ConfirmDialog open onClose={() => setRotate(null)} title={t('rotateTitle')} description={t('rotateText')} confirmLabel={t('rotate')} reason="optional"
          onConfirm={async (reason) => { const r = await post(`/api/v1/admin/api-keys/${rotate.id}/rotate`, { graceHours: Number(grace) || 0, reason: reason || undefined }); setSecret(keyOf(r)) }} onDone={() => { setRotate(null); q.reload() }}>
          <Input label={t('graceLabel')} hint={t('graceHint')} type="number" min={0} value={grace} onChange={(e) => setGrace(e.target.value)} />
        </ConfirmDialog>
      )}
      {revoke && (
        <ConfirmDialog open onClose={() => setRevoke(null)} title={t('revokeTitle')} description={t('revokeText')} confirmLabel={t('revoke')} tone="danger" reason="required"
          onConfirm={(reason) => post(`/api/v1/admin/api-keys/${revoke.id}/revoke`, { reason })} onDone={() => { toast.success(t('revokeDone')); setRevoke(null); q.reload() }} />
      )}
      <Modal open={!!secret} onClose={() => setSecret(undefined)} title={t('secretTitle')} description={t('secretText')} footer={<Button variant="primary" onClick={() => setSecret(undefined)}>{t('secretDone')}</Button>}>
        {secret && <SecretReveal value={secret.value} />}
      </Modal>
    </div>
  )
}

function Scopes({ client }: { client: Row }) {
  const t = useTranslations('admin.platformClients.scopes')
  const toast = useToast()
  const registry = useQuery(async () => unwrapList<Row>(await get('/api/v1/admin/scope-registry')), [])
  const current = useQuery(async () => unwrapList<Row>(await get(`${BASE}/${client.id}/permissions`)), [client.id])
  const [draft, setDraft] = useState<Set<string>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const granted = draft ?? new Set((current.data ?? []).map((p) => String(p.scope)))
  const dirty = !!draft

  function toggle(scope: string) {
    const next = new Set(granted)
    next.has(scope) ? next.delete(scope) : next.add(scope)
    setDraft(next)
  }
  async function save() {
    setBusy(true)
    setError(undefined)
    try {
      await put(`${BASE}/${client.id}/permissions`, { scopes: Array.from(granted).sort() })
      toast.success(t('saved'))
      setDraft(undefined)
      current.reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  // Sans les deux lectures, rien n'est modifiable : enregistrer sur une liste vide effacerait les portées accordées.
  if (!registry.data) return <AsyncBlock query={registry} skeleton={<SkeletonLines lines={6} />}>{() => null}</AsyncBlock>
  if (!current.data) return <AsyncBlock query={current} skeleton={<SkeletonLines lines={6} />}>{() => null}</AsyncBlock>
  return (
    <div className="space-y-5">
      <p className="text-[13.5px] text-adm-mute">{t('text')}</p>
      <div className="divide-y divide-adm-hair overflow-hidden rounded-xl border border-adm-line">
        {(registry.data ?? []).map((res) => (
          <div key={res.code} className="px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-adm-mono text-[12.5px] font-medium text-adm-ink">{res.code}</p>
              <p className="truncate text-[12.5px] text-adm-faint">{res.description}</p>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(res.availableActions ?? []).map((a: string) => {
                const scope = `${res.code}:${a}`
                const on = granted.has(scope) || granted.has(`${res.code}:*`) || granted.has('*')
                return (
                  <button key={scope} type="button" aria-pressed={on} onClick={() => toggle(scope)} className={`rounded-md border px-2.5 py-1 font-adm-mono text-[12px] transition-colors ${on ? 'border-adm-ink bg-adm-ink text-adm-paper' : 'border-adm-line bg-adm-panel text-adm-mute hover:border-adm-faint'}`}>
                    {a}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex justify-end gap-2">
        {dirty && <Button variant="ghost" onClick={() => setDraft(undefined)}>{t('reset')}</Button>}
        <Button write variant="primary" disabled={!dirty} loading={busy} onClick={save}>{t('save')}</Button>
      </div>
    </div>
  )
}

function Journal({ client }: { client: Row }) {
  const t = useTranslations('admin.platformClients.journal')
  const locale = useLocale()
  const q = useQuery(async () => unwrapList<Row>(await get(`${BASE}/${client.id}/audit-logs`, { size: 30, page: 0 })), [client.id])
  return (
    <div className="overflow-hidden rounded-xl border border-adm-line">
      <DataTable<Row>
        rows={q.data}
        loading={q.loading}
        error={q.error}
        onRetry={q.reload}
        rowKey={(r) => String(r.id)}
        skeletonRows={4}
        columns={[
          { key: 'when', header: t('when'), cell: (r) => <span className="whitespace-nowrap text-adm-mute">{formatDateTime(r.occurredAt, locale)}</span> },
          { key: 'outcome', header: t('outcome'), cell: (r) => <Status value={r.outcome} tone={r.outcome === 'SUCCESS' ? 'ok' : 'bad'} /> },
          { key: 'endpoint', header: t('endpoint'), cell: (r) => <span className="font-adm-mono text-[12px] text-adm-mute"><b className="font-medium text-adm-ink">{r.httpMethod}</b> {r.endpoint}</span> },
          { key: 'ip', header: t('ip'), hideBelow: 'md', cell: (r) => <span className="font-adm-mono text-[12px] text-adm-faint">{r.ipAddress ?? '—'}</span> },
        ]}
      />
    </div>
  )
}

function ClientDetail({ client }: { client: Row }) {
  const t = useTranslations('admin.platformClients')
  const [tab, setTab] = useState('keys')
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[110px_1fr] gap-x-6 gap-y-2.5 text-[13.5px]">
        <span className="text-adm-faint">{t('detail.clientId')}</span><Id value={client.clientId} full className="break-all" />
        <span className="text-adm-faint">{t('detail.platform')}</span><span><Tag>{client.platformCode}</Tag> <Tag tone={client.environment === 'PROD' ? 'warn' : 'neutral'}>{client.environment}</Tag></span>
        <span className="text-adm-faint">{t('detail.status')}</span><Status value={client.status} />
        <span className="text-adm-faint">{t('detail.contact')}</span><span>{client.contactEmail ?? '—'}</span>
        {client.description && <><span className="text-adm-faint">{t('detail.description')}</span><span className="text-adm-mute">{client.description}</span></>}
      </div>
      <Tabs value={tab} onChange={setTab} items={[{ id: 'keys', label: t('tabs.keys') }, { id: 'scopes', label: t('tabs.scopes') }, { id: 'journal', label: t('tabs.journal') }]} />
      {tab === 'keys' && <Keys client={client} />}
      {tab === 'scopes' && <Scopes client={client} />}
      {tab === 'journal' && <Journal client={client} />}
    </div>
  )
}

export default function PlatformClients() {
  const t = useTranslations('admin.platformClients')
  const c = useTranslations('admin.common')
  const locale = useLocale()
  const [create, setCreate] = useState(false)
  const [version, setVersion] = useState(0)
  const options = useStatusOptions(STATUSES)
  const filters: FilterDef[] = [
    { key: 'platformCode', label: t('filters.platform'), type: 'text' },
    { key: 'environment', label: t('filters.environment'), type: 'select', options: [{ value: '', label: c('all') }, ...['DEV', 'STAGING', 'PROD'].map((v) => ({ value: v, label: v }))] },
    { key: 'status', label: t('filters.status'), type: 'select', options },
  ]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<Button write variant="primary" icon={<Plus size={14} />} onClick={() => setCreate(true)}>{t('create.button')}</Button>} />
      <ResourceList<Row>
        key={version}
        path={BASE}
        widenSearch
        filters={filters}
        pageSize={20}
        rowKey={(r) => String(r.id)}
        drawerWidth="max-w-3xl"
        detailTitle={(r) => r.name}
        detail={(r) => <ClientDetail client={r} />}
        columns={[
          { key: 'name', header: t('cols.name'), cell: (r) => <span className="inline-flex items-center gap-2 font-medium"><KeyRound size={14} className="text-adm-faint" />{r.name}</span> },
          { key: 'platform', header: t('cols.platform'), hideBelow: 'md', cell: (r) => <Tag>{r.platformCode}</Tag> },
          { key: 'env', header: t('cols.environment'), cell: (r) => <Tag tone={r.environment === 'PROD' ? 'warn' : 'neutral'}>{r.environment}</Tag> },
          { key: 'status', header: t('cols.status'), cell: (r) => <Status value={r.status} /> },
          { key: 'client', header: t('cols.clientId'), hideBelow: 'lg', cell: (r) => <Id value={r.clientId} /> },
          { key: 'created', header: t('cols.created'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.createdAt, locale)}</span> },
        ]}
        actions={[
          { id: 'suspend', label: t('actions.suspend'), show: (r) => r.status === 'ACTIVE', title: t('actions.suspendTitle'), text: t('actions.suspendText'), confirmLabel: t('actions.suspend'), success: t('actions.suspendDone'), reason: 'none', run: (r) => patch(`${BASE}/${r.id}`, { status: 'SUSPENDED' }) },
          { id: 'activate', label: t('actions.activate'), show: (r) => r.status === 'SUSPENDED', title: t('actions.activateTitle'), text: t('actions.activateText'), confirmLabel: t('actions.activate'), success: t('actions.activateDone'), reason: 'none', run: (r) => patch(`${BASE}/${r.id}`, { status: 'ACTIVE' }) },
          { id: 'decommission', label: t('actions.decommission'), tone: 'danger', show: (r) => r.status !== 'DECOMMISSIONED', title: t('actions.decommissionTitle'), text: t('actions.decommissionText'), confirmLabel: t('actions.decommission'), success: t('actions.decommissionDone'), reason: 'none', run: (r) => patch(`${BASE}/${r.id}`, { status: 'DECOMMISSIONED' }) },
        ]}
      />
      <CreateDialog open={create} onClose={() => setCreate(false)} onDone={() => setVersion((v) => v + 1)} />
    </>
  )
}
