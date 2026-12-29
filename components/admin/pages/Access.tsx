'use client'

import UuidField from '../pickers/UuidField'
import { UserPlus, UserMinus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { del, errorText, patch, post } from '@/lib/admin/client/api'
import IdActions from '../IdActions'
import type { IdAction } from '../IdActions'
import ResourceList from '../ResourceList'
import type { FilterDef } from '../ResourceList'
import Button from '../ui/Button'
import { Modal } from '../ui/Dialog'
import { Input } from '../ui/Field'
import { Notice, PageHeader } from '../ui/Layout'
import { JsonView } from '../ui/Misc'
import { Status, Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function AssignDialog({ mode, onClose }: { mode: 'assign' | 'remove' | null; onClose: () => void }) {
  const t = useTranslations('admin.access.assign')
  const c = useTranslations('admin.common')
  const toast = useToast()
  const [v, setV] = useState({ tenantId: '', targetUserId: '', roleCode: '', scopeId: '', assignmentId: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }))
  const setVal = (k: keyof typeof v) => (value: string) => setV((s) => ({ ...s, [k]: value }))
  const ok = mode === 'assign' ? UUID.test(v.tenantId.trim()) && UUID.test(v.targetUserId.trim()) && v.roleCode.trim() && (!v.scopeId.trim() || UUID.test(v.scopeId.trim())) : UUID.test(v.assignmentId.trim()) && UUID.test(v.tenantId.trim())
  async function submit() {
    setBusy(true)
    setError(undefined)
    try {
      if (mode === 'assign') await post('/api/v1/admin/roles/assignments', { tenantId: v.tenantId.trim(), targetUserId: v.targetUserId.trim(), roleCode: v.roleCode.trim(), scopeId: v.scopeId.trim() || undefined })
      else await del(`/api/v1/admin/roles/assignments/${v.assignmentId.trim()}`, { tenantId: v.tenantId.trim() })
      toast.success(mode === 'assign' ? t('assigned') : t('removed'))
      onClose()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={!!mode} onClose={onClose} title={mode === 'assign' ? t('title') : t('removeTitle')} description={mode === 'assign' ? t('text') : t('removeText')} footer={<><Button variant="ghost" onClick={onClose}>{c('cancel')}</Button><Button write variant={mode === 'remove' ? 'danger-solid' : 'primary'} loading={busy} disabled={!ok} onClick={submit}>{mode === 'assign' ? t('submit') : t('removeSubmit')}</Button></>}>
      <div className="space-y-4">
        <UuidField data-autofocus label={t('tenantId')} kind="tenant" value={v.tenantId} onChange={setVal('tenantId')} />
        {mode === 'assign' ? (
          <>
            <UuidField label={t('targetUserId')} kind="user" value={v.targetUserId} onChange={setVal('targetUserId')} />
            <Input label={t('roleCode')} mono placeholder="AGENCY_MANAGER" value={v.roleCode} onChange={set('roleCode')} />
            <UuidField label={t('scopeId')} hint={t('scopeHint')} kind="agency" value={v.scopeId} onChange={setVal('scopeId')} />
          </>
        ) : (
          <UuidField label={t('assignmentId')} kind="assignment" value={v.assignmentId} onChange={setVal('assignmentId')} onPick={(item) => setV((s) => ({ ...s, tenantId: item.meta?.tenantId || s.tenantId }))} />
        )}
        {error && <Notice tone="bad">{error}</Notice>}
      </div>
    </Modal>
  )
}

function ManageRoles() {
  const t = useTranslations('admin.access.manage')
  const perms = (v: string) => v.split(/[\s,;]+/).filter(Boolean)
  const actions: IdAction[] = [
    {
      id: 'create', title: t('create.title'), text: t('create.text'), confirmLabel: t('create.confirm'), success: t('create.done'),
      fields: [
        { name: 'tenantId', label: t('tenantId'), kind: 'uuid', required: true, picker: { kind: 'tenant' } },
        { name: 'code', label: t('code'), required: true, placeholder: 'AGENCY_MANAGER' },
        { name: 'name', label: t('name'), required: true },
        { name: 'scopeType', label: t('scopeType'), kind: 'select', required: true, initial: 'TENANT', options: ['SYSTEM', 'TENANT', 'ORGANIZATION', 'AGENCY'].map((v) => ({ value: v, label: v })) },
        { name: 'permissions', label: t('permissions'), kind: 'textarea', hint: t('permissionsHint') },
      ],
      run: (v) => post('/api/v1/admin/roles', { tenantId: v.tenantId, code: v.code, name: v.name, scopeType: v.scopeType, permissions: perms(v.permissions) }),
    },
    {
      id: 'update', title: t('update.title'), text: t('update.text'), confirmLabel: t('update.confirm'), success: t('update.done'),
      fields: [
        { name: 'roleId', label: t('roleId'), kind: 'uuid', required: true, picker: { kind: 'role' } },
        { name: 'tenantId', label: t('tenantId'), kind: 'uuid', required: true, picker: { kind: 'tenant' } },
        { name: 'name', label: t('name') },
        { name: 'permissions', label: t('permissions'), kind: 'textarea', hint: t('permissionsHint') },
      ],
      run: (v) => patch(`/api/v1/admin/roles/${v.roleId}`, { tenantId: v.tenantId, name: v.name || undefined, permissions: v.permissions ? perms(v.permissions) : undefined }),
    },
    {
      id: 'delete', title: t('delete.title'), text: t('delete.text'), confirmLabel: t('delete.confirm'), tone: 'danger', success: t('delete.done'),
      fields: [{ name: 'roleId', label: t('roleId'), kind: 'uuid', required: true, picker: { kind: 'role' } }],
      run: (v) => del(`/api/v1/admin/roles/${v.roleId}`),
    },
  ]
  return <IdActions actions={actions} columns={3} />
}

export default function Access() {
  const t = useTranslations('admin.access')
  const [tab, setTab] = useState('roles')
  const [mode, setMode] = useState<'assign' | 'remove' | null>(null)
  const scopeFilter: FilterDef[] = [{ key: 'module', label: t('filters.module'), type: 'text' }]
  const perms = (r: Row) => (Array.isArray(r.permissions ?? r.permissionCodes) ? (r.permissions ?? r.permissionCodes) : []) as string[]
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={<><Button write variant="ghost" icon={<UserMinus size={14} />} onClick={() => setMode('remove')}>{t('assign.removeButton')}</Button><Button write variant="primary" icon={<UserPlus size={14} />} onClick={() => setMode('assign')}>{t('assign.button')}</Button></>} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'roles', label: t('tabs.roles') }, { id: 'definitions', label: t('tabs.definitions') }, { id: 'permissions', label: t('tabs.permissions') }, { id: 'manage', label: t('tabs.manage') }]} />
        {tab === 'roles' && (
          <ResourceList<Row>
            path="/api/v1/admin/roles"
            paginate={false}
            rowKey={(r) => String(r.id ?? r.code)}
            detailTitle={(r) => r.name ?? r.code}
            detail={(r) => (<div className="space-y-4"><p className="font-adm-mono text-[12.5px] text-adm-mute">{r.code}</p><div className="flex flex-wrap gap-1.5">{perms(r).map((p) => <Tag key={p}>{p}</Tag>)}</div></div>)}
            columns={[
              { key: 'code', header: t('cols.code'), cell: (r) => <span className="font-adm-mono text-[12.5px] font-medium">{r.code}</span> },
              { key: 'name', header: t('cols.name'), cell: (r) => r.name },
              { key: 'scope', header: t('cols.scope'), hideBelow: 'md', cell: (r) => <Tag>{r.scopeType}</Tag> },
              { key: 'perms', header: t('cols.permissions'), align: 'right', cell: (r) => <span className="tnum">{perms(r).length}</span> },
            ]}
          />
        )}
        {tab === 'definitions' && (
          <ResourceList<Row>
            path="/api/v1/admin/role-definitions"
            paginate={false}
            rowKey={(r) => String(r.id)}
            detailTitle={(r) => r.name}
            detail={(r) => (<div className="space-y-4"><p className="font-adm-mono text-[12.5px] text-adm-mute">{r.templateCode}</p><div className="flex flex-wrap gap-1.5">{perms(r).map((p) => <Tag key={p}>{p}</Tag>)}</div><JsonView value={{ tenantId: r.tenantId, protected: r.protectedDefinition, kernelRoleId: r.kernelRoleId, kernelSynced: r.kernelSynced }} /></div>)}
            columns={[
              { key: 'tpl', header: t('cols.code'), cell: (r) => <span className="font-adm-mono text-[12.5px] font-medium">{r.templateCode}</span> },
              { key: 'name', header: t('cols.name'), cell: (r) => r.name },
              { key: 'scope', header: t('cols.scope'), hideBelow: 'md', cell: (r) => <Tag>{r.scopeType}</Tag> },
              { key: 'sync', header: t('cols.kernel'), cell: (r) => <Status value={r.kernelSynced ? 'TRUE' : 'FALSE'} tone={r.kernelSynced ? 'ok' : 'warn'} label={r.kernelSynced ? t('synced') : t('notSynced')} /> },
            ]}
          />
        )}
        {tab === 'permissions' && (
          <ResourceList<Row>
            path="/api/v1/admin/permissions"
            paginate={false}
            filters={scopeFilter}
            rowKey={(r) => String(r.code)}
            detailTitle={(r) => r.code}
            columns={[
              { key: 'code', header: t('cols.code'), cell: (r) => <span className="font-adm-mono text-[12.5px] font-medium">{r.code}</span> },
              { key: 'module', header: t('cols.module'), hideBelow: 'md', cell: (r) => <Tag>{r.module}</Tag> },
              { key: 'desc', header: t('cols.description'), hideBelow: 'lg', cell: (r) => <span className="line-clamp-1 max-w-[380px] text-adm-mute">{r.description ?? r.name}</span> },
              { key: 'assignable', header: t('cols.assignable'), cell: (r) => <Status value={r.assignable ? 'TRUE' : 'FALSE'} tone={r.assignable ? 'ok' : 'neutral'} label={r.assignable ? t('yes') : t('no')} /> },
            ]}
            clientFilter={(r, f) => !f.module || String(r.module ?? '').toLowerCase().includes(f.module.toLowerCase())}
          />
        )}
        {tab === 'manage' && <ManageRoles />}
      </div>
      <AssignDialog mode={mode} onClose={() => setMode(null)} />
    </>
  )
}
