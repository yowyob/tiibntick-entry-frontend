'use client'

import { AsyncBlock, SkeletonLines } from '../ui/States'
import UuidField from '../pickers/UuidField'
import { Send } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { errorText, get, post, unwrap } from '@/lib/admin/client/api'
import { useQuery } from '@/lib/admin/client/use-query'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import { Input, Select, Switch, Textarea } from '../ui/Field'
import { Notice, PageHeader, Panel } from '../ui/Layout'
import { JsonView } from '../ui/Misc'
import { Tag } from '../ui/Status'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'

type Row = Record<string, any>
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function Plan() {
  const t = useTranslations('admin.notifications.plan')
  const q = useQuery(async () => unwrap<Row>(await get('/api/v1/admin/notifications/channel-plan')), [])
  if (!q.data) return <AsyncBlock query={q} skeleton={<SkeletonLines lines={7} />}>{() => null}</AsyncBlock>
  const kinds = (q.data?.kinds ?? {}) as Record<string, Row>
  return (
    <Panel title={t('title')} description={t('text')} flush>
      <table className="w-full text-left text-[13.5px]">
        <thead>
          <tr className="border-b border-adm-line text-[11.5px] uppercase tracking-[0.08em] text-adm-faint">
            <th className="px-5 py-2.5 font-medium">{t('kind')}</th>
            <th className="px-5 py-2.5 font-medium">{t('channels')}</th>
            <th className="hidden px-5 py-2.5 font-medium md:table-cell">{t('rules')}</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(kinds).map(([kind, v]) => (
            <tr key={kind} className="border-b border-adm-hair last:border-0">
              <td className="px-5 py-3.5 font-adm-mono text-[12.5px] font-medium">{kind}</td>
              <td className="px-5 py-3.5"><div className="flex flex-wrap gap-1.5">{(v.channels ?? []).map((c: string) => <Tag key={c}>{c}</Tag>)}</div></td>
              <td className="hidden px-5 py-3.5 text-[12.5px] text-adm-mute md:table-cell">
                {v.smsOnlyIfWhatsappFailed && <span className="mr-3">{t('smsFallback')}</span>}
                {v.withoutAddress && <span className="mr-3">{t('withoutAddress')}</span>}
                {v.overridden && <Tag tone="info">{t('overridden')}</Tag>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-adm-hair px-5 py-3 text-[12.5px] text-adm-faint">{t('dedupe', { seconds: q.data?.dedupeSeconds ?? 0 })}</p>
      {q.data?.platformSender && <PlatformSender value={q.data.platformSender as Row} />}
    </Panel>
  )
}

/** D-429: how messages reach the Kernel: as the platform backend (accepted), by the service account (refused), or not known yet. */
function PlatformSender({ value }: { value: Row }) {
  const t = useTranslations('admin.notifications.plan.sender')
  const mode = String(value.mode ?? '')
  const state = String(value.state ?? 'UNKNOWN')
  const tone = state === 'ACCEPTED' ? 'ok' : state === 'REFUSED' ? 'warn' : 'info'
  const key = mode === 'OFF' ? 'OFF' : mode === 'ON' && state === 'REFUSED' ? 'ON_REFUSED' : state
  return (
    <div className="border-t border-adm-hair px-5 py-4">
      <Notice tone={mode === 'OFF' ? 'info' : tone} title={t('title')}>
        {t(key, { retryAt: value.retryAt ? new Date(String(value.retryAt)).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '' })}
      </Notice>
    </div>
  )
}

function Probe() {
  const t = useTranslations('admin.notifications.probe')
  const [userId, setUserId] = useState('')
  const [email, setEmail] = useState('')
  const [channels, setChannels] = useState('')
  const [matrix, setMatrix] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<unknown>()
  async function run() {
    setBusy(true)
    setError(undefined)
    setResult(undefined)
    try {
      const list = channels.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)
      setResult(await post('/api/v1/admin/notifications/probe', { userId: userId.trim() || undefined, email: email.trim() || undefined, channels: list.length ? list : undefined, matrix: matrix || undefined }))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Panel title={t('title')} description={t('text')}>
      <div className="grid gap-5 sm:grid-cols-2">
        <UuidField label={t('userId')} kind="user" value={userId} onChange={setUserId} error={userId && !UUID.test(userId.trim()) ? t('invalidUuid') : undefined} />
        <Input label={t('email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label={t('channels')} hint={t('channelsHint')} mono placeholder="IN_APP, EMAIL" value={channels} onChange={(e) => setChannels(e.target.value)} wrapperClassName="sm:col-span-2" />
        <div className="sm:col-span-2"><Switch checked={matrix} onChange={setMatrix} label={t('matrix')} hint={t('matrixHint')} /></div>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <Button write variant="primary" loading={busy} disabled={!(UUID.test(userId.trim()) || email.trim())} onClick={run}>{t('run')}</Button>
        {error && <span className="text-[13px] text-adm-bad">{error}</span>}
      </div>
      {result !== undefined && <div className="mt-6"><p className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-adm-faint">{t('result')}</p><JsonView value={result} /></div>}
    </Panel>
  )
}

function Broadcast() {
  const t = useTranslations('admin.notifications.broadcast')
  const toast = useToast()
  const [audience, setAudience] = useState('FREELANCERS')
  const [kind, setKind] = useState('INFO')
  const [ids, setIds] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [last, setLast] = useState<Row>()
  const userIds = ids.split(/[\s,;]+/).filter(Boolean)
  const badIds = audience === 'USERS' && (userIds.length === 0 || userIds.some((i) => !UUID.test(i)))
  const ready = title.trim().length > 0 && message.trim().length > 0 && !badIds

  return (
    <div className="space-y-6">
      <Panel title={t('title')} description={t('text')}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label={t('audience')} value={audience} onChange={(e) => setAudience(e.target.value)}>
            {['FREELANCERS', 'CLIENTS', 'ALL', 'USERS'].map((a) => <option key={a} value={a}>{t(`audiences.${a}`)}</option>)}
          </Select>
          <Select label={t('kind')} value={kind} onChange={(e) => setKind(e.target.value)} hint={t(`kinds.${kind}`)}>
            {['INFO', 'IMPORTANT', 'CRITICAL'].map((k) => <option key={k} value={k}>{k}</option>)}
          </Select>
          {audience === 'USERS' && <UuidField label={t('addUser')} kind="user" value="" onChange={(v) => UUID.test(v.trim()) && !userIds.includes(v.trim()) && setIds((cur) => (cur.trim() ? cur.trim() + '\n' : '') + v.trim())} wrapperClassName="sm:col-span-2" />}
          {audience === 'USERS' && <Textarea label={t('userIds')} hint={t('userIdsHint')} value={ids} onChange={(e) => setIds(e.target.value)} className="font-adm-mono text-[12px]" wrapperClassName="sm:col-span-2" error={badIds && ids ? t('invalidIds') : undefined} />}
          <Input label={t('subject')} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} hint={`${title.length}/120`} wrapperClassName="sm:col-span-2" />
          <Textarea label={t('body')} rows={5} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} hint={`${message.length}/1000`} wrapperClassName="sm:col-span-2" />
        </div>
        {kind === 'CRITICAL' && <div className="mt-5"><Notice tone="warn">{t('criticalWarning')}</Notice></div>}
        <div className="mt-5 flex justify-end">
          <Button write variant="primary" icon={<Send size={14} />} disabled={!ready} onClick={() => setConfirm(true)}>{t('send')}</Button>
        </div>
      </Panel>
      {last && (
        <Notice tone={Number(last.failed) > 0 ? 'warn' : 'ok'} title={t('resultTitle')}>
          {t('resultText', { recipients: last.recipients ?? 0, sent: last.sent ?? 0, failed: last.failed ?? 0 })}
        </Notice>
      )}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title={t('confirmTitle')} description={t('confirmText', { audience: t(`audiences.${audience}`) })} confirmLabel={t('send')} tone={kind === 'CRITICAL' ? 'danger' : 'primary'} reason="none"
        onConfirm={async () => { const r = unwrap<Row>(await post('/api/v1/admin/tnt-go-freelancer/broadcast', { audience, kind, title: title.trim(), message: message.trim(), userIds: audience === 'USERS' ? userIds : undefined })); setLast(r) }}
        onDone={() => { toast.success(t('sent')); setTitle(''); setMessage('') }} />
    </div>
  )
}

export default function Notifications() {
  const t = useTranslations('admin.notifications')
  const [tab, setTab] = useState('plan')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'plan', label: t('tabs.plan') }, { id: 'broadcast', label: t('tabs.broadcast') }, { id: 'probe', label: t('tabs.probe') }]} />
        {tab === 'plan' && <Plan />}
        {tab === 'broadcast' && <Broadcast />}
        {tab === 'probe' && <Probe />}
      </div>
    </>
  )
}
