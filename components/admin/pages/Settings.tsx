'use client'

import { AsyncBlock, SkeletonForm } from '../ui/States'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import { ApiError, del, errorText, get, put, unwrap } from '@/lib/admin/client/api'
import { useQuery } from '@/lib/admin/client/use-query'
import ResourceList from '../ResourceList'
import Button from '../ui/Button'
import { Input, Switch } from '../ui/Field'
import { Notice, PageHeader, Panel } from '../ui/Layout'
import { Id } from '../ui/Misc'
import Tabs from '../ui/Tabs'
import { useToast } from '../ui/Toast'
import AccountGate from './AccountGate'
import HandoverRules from './HandoverRules'

type Row = Record<string, any>

/** Champ, plage acceptée (D-131) et groupe d'affichage des seuils de livraison (spécification §5.1.1). */
const THRESHOLDS: Array<{ group: string; fields: Array<{ key: string; min: number; max: number }> }> = [
  { group: 'attempts', fields: [{ key: 'maxDeliveryAttempts', min: 1, max: 10 }, { key: 'maxFailedReturns', min: 1, max: 10 }] },
  { group: 'storage', fields: [{ key: 'relayStorageDays', min: 1, max: 60 }, { key: 'relayStorageReminderDaysBefore', min: 0, max: 59 }, { key: 'independentRelayStorageMinDays', min: 1, max: 60 }, { key: 'independentRelayStorageMaxDays', min: 1, max: 60 }] },
  { group: 'alerts', fields: [{ key: 'pickupLateGraceMinutes', min: 0, max: 1440 }, { key: 'deliveryLateGraceMinutes', min: 0, max: 1440 }, { key: 'etaExceededGraceMinutes', min: 0, max: 1440 }, { key: 'gpsSignalLostMinutes', min: 1, max: 1440 }, { key: 'prolongedStopMinutes', min: 1, max: 1440 }] },
  { group: 'fallback', fields: [{ key: 'deliveryLateFallbackHoursStandard', min: 1, max: 720 }, { key: 'deliveryLateFallbackHoursExpress', min: 1, max: 720 }, { key: 'deliveryLateFallbackHoursSameDay', min: 1, max: 720 }] },
]
const ALL_FIELDS = THRESHOLDS.flatMap((g) => g.fields)

function Thresholds() {
  const t = useTranslations('admin.settings.thresholds')
  const toast = useToast()
  const q = useQuery(async () => unwrap<Row>(await get('/api/v1/admin/settings/delivery-thresholds')), [])
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [stale, setStale] = useState(false)

  useEffect(() => {
    if (q.data) setDraft(Object.fromEntries(ALL_FIELDS.map((f) => [f.key, String(q.data![f.key] ?? '')])))
  }, [q.data])

  const problems = useMemo(() => {
    const out: Record<string, string> = {}
    for (const f of ALL_FIELDS) {
      const raw = draft[f.key]
      const n = Number(raw)
      if (raw === '' || raw === undefined || !Number.isInteger(n)) out[f.key] = t('errors.integer')
      else if (n < f.min || n > f.max) out[f.key] = t('errors.range', { min: f.min, max: f.max })
    }
    const g = (k: string) => Number(draft[k])
    if (!out.independentRelayStorageMinDays && !out.independentRelayStorageMaxDays && g('independentRelayStorageMinDays') > g('independentRelayStorageMaxDays')) out.independentRelayStorageMinDays = t('errors.minMax')
    if (!out.relayStorageReminderDaysBefore && !out.relayStorageDays && g('relayStorageReminderDaysBefore') >= g('relayStorageDays')) out.relayStorageReminderDaysBefore = t('errors.reminder')
    return out
  }, [draft, t])

  const dirty = q.data ? ALL_FIELDS.some((f) => String(q.data![f.key]) !== draft[f.key]) : false

  async function save() {
    if (!q.data) return
    setBusy(true)
    setError(undefined)
    try {
      const body = { ...Object.fromEntries(ALL_FIELDS.map((f) => [f.key, Number(draft[f.key])])), version: q.data.version }
      await put('/api/v1/admin/settings/delivery-thresholds', body)
      toast.success(t('saved'))
      setStale(false)
      q.reload()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setStale(true)
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (!q.data) return <AsyncBlock query={q} skeleton={<SkeletonForm fields={6} />}>{() => null}</AsyncBlock>

  return (
    <div className="space-y-6">
      {THRESHOLDS.map((g, gi) => (
        <Panel key={g.group} index={gi} title={t(`groups.${g.group}.title`)} description={t(`groups.${g.group}.text`)}>
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {g.fields.map((f) => (
              <Input key={f.key} type="number" inputMode="numeric" min={f.min} max={f.max} label={t(`fields.${f.key}.label`)} hint={t(`fields.${f.key}.hint`, { min: f.min, max: f.max })} value={draft[f.key] ?? ''} error={problems[f.key]} onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))} className="tnum" />
            ))}
          </div>
        </Panel>
      ))}
      {error && (
        <Notice tone="bad" action={stale ? <Button size="sm" onClick={() => { setError(undefined); setStale(false); q.reload() }}>{t('reload')}</Button> : undefined}>
          {stale ? t('versionConflict') : error}
        </Notice>
      )}
      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-xl border border-adm-line bg-adm-panel/95 px-5 py-3 shadow-[0_8px_24px_-12px_rgba(20,19,15,0.25)] backdrop-blur">
        <p className="text-[12.5px] text-adm-faint">{t('journaled', { version: q.data?.version ?? 0 })}</p>
        <div className="flex gap-2">
          <Button variant="ghost" disabled={!dirty || busy} onClick={() => q.data && setDraft(Object.fromEntries(ALL_FIELDS.map((f) => [f.key, String(q.data![f.key] ?? '')])))}>{t('reset')}</Button>
          <Button write variant="primary" loading={busy} disabled={!dirty || Object.keys(problems).length > 0} onClick={save}>{t('save')}</Button>
        </div>
      </div>

      <ResourceList<Row>
        title={t('overrides.title')}
        description={t('overrides.text')}
        path="/api/v1/admin/settings/delivery-thresholds/organizations"
        paginate={false}
        rowKey={(r) => String(r.organizationId)}
        detailTitle={() => t('overrides.detail')}
        actions={[{ id: 'remove', label: t('overrides.remove'), tone: 'danger', title: t('overrides.removeTitle'), text: t('overrides.removeText'), confirmLabel: t('overrides.remove'), success: t('overrides.removeDone'), reason: 'none', run: (r) => del(`/api/v1/organizations/${r.organizationId}/settings/delivery-thresholds`) }]}
        empty={<p className="px-6 py-10 text-center text-[13.5px] text-adm-mute">{t('overrides.empty')}</p>}
        columns={[
          { key: 'org', header: t('overrides.org'), cell: (r) => <Id value={r.organizationId} full /> },
          { key: 'n', header: t('overrides.count'), align: 'right', cell: (r) => <span className="tnum">{Object.entries(r).filter(([k, v]) => v !== null && !['organizationId', 'updatedAt', 'updatedBy', 'version'].includes(k)).length}</span> },
        ]}
      />
    </div>
  )
}

const OPTION_SWITCHES = ['announcementMarketplaceEnabled', 'freelancerModeEnabled', 'requireFreelancerApproval', 'pointRelaisModeEnabled', 'disputeManagementEnabled', 'smartDisputeResolutionEnabled', 'blockchainEnabled'] as const
const OPTION_NUMBERS = ['maxFreelancerConcurrentMissions', 'maxCourierAnnouncementResponses', 'disputeFilingWindowDays', 'tvaRate'] as const

function Options() {
  const t = useTranslations('admin.settings.options')
  const toast = useToast()
  const q = useQuery(async () => unwrap<Row>(await get('/api/v1/admin/settings/tnt-platform-options')), [])
  const [draft, setDraft] = useState<Row>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  useEffect(() => { if (q.data) setDraft({ ...q.data }) }, [q.data])
  const dirty = !!q.data && JSON.stringify(draft) !== JSON.stringify(q.data)

  async function save() {
    setBusy(true)
    setError(undefined)
    try {
      const body: Row = { blockchainNetwork: draft.blockchainNetwork ?? undefined, defaultCurrency: draft.defaultCurrency }
      for (const k of OPTION_SWITCHES) body[k] = !!draft[k]
      for (const k of OPTION_NUMBERS) body[k] = draft[k] === '' || draft[k] === null || draft[k] === undefined ? undefined : Number(draft[k])
      await put('/api/v1/admin/settings/tnt-platform-options', body)
      toast.success(t('saved'))
      q.reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (!q.data) return <AsyncBlock query={q} skeleton={<SkeletonForm fields={4} />}>{() => null}</AsyncBlock>
  return (
    <div className="space-y-6">
      <Panel title={t('switches.title')} description={t('switches.text')}>
        <div className="-my-2 divide-y divide-adm-hair">
          {OPTION_SWITCHES.map((k) => (
            <Switch key={k} checked={!!draft[k]} onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))} label={t(`switch.${k}.label`)} hint={t(`switch.${k}.hint`)} />
          ))}
        </div>
      </Panel>
      <Panel title={t('numbers.title')}>
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {OPTION_NUMBERS.map((k) => (
            <Input key={k} type="number" step={k === 'tvaRate' ? '0.001' : '1'} label={t(`number.${k}.label`)} hint={t(`number.${k}.hint`)} value={draft[k] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} className="tnum" />
          ))}
          <Input label={t('defaultCurrency')} mono value={draft.defaultCurrency ?? ''} onChange={(e) => setDraft((d) => ({ ...d, defaultCurrency: e.target.value.toUpperCase() }))} maxLength={3} />
          <Input label={t('blockchainNetwork')} value={draft.blockchainNetwork ?? ''} onChange={(e) => setDraft((d) => ({ ...d, blockchainNetwork: e.target.value }))} />
        </div>
      </Panel>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-xl border border-adm-line bg-adm-panel/95 px-5 py-3 shadow-[0_8px_24px_-12px_rgba(20,19,15,0.25)] backdrop-blur">
        <p className="text-[12.5px] text-adm-faint">{t('journaled')}</p>
        <div className="flex gap-2">
          <Button variant="ghost" disabled={!dirty || busy} onClick={() => q.data && setDraft({ ...q.data })}>{t('reset')}</Button>
          <Button write variant="primary" loading={busy} disabled={!dirty || !String(draft.defaultCurrency ?? '').trim()} onClick={save}>{t('save')}</Button>
        </div>
      </div>
    </div>
  )
}

export default function Settings() {
  const t = useTranslations('admin.settings')
  const [tab, setTab] = useState('thresholds')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'thresholds', label: t('tabs.thresholds') }, { id: 'handover', label: t('tabs.handover') }, { id: 'gate', label: t('tabs.gate') }, { id: 'options', label: t('tabs.options') }]} />
        {tab === 'thresholds' && <Thresholds />}
        {tab === 'handover' && <HandoverRules onOpenThresholds={() => setTab('thresholds')} />}
        {tab === 'gate' && <AccountGate />}
        {tab === 'options' && <Options />}
      </div>
    </>
  )
}
