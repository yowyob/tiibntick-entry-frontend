'use client'

import type { PickerKind } from '../pickers/types'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { post, put } from '@/lib/admin/client/api'
import { formatDateTime, hoursSince } from '@/lib/admin/client/format'
import CaseBoard from '../cases/CaseBoard'
import { TempPasswordDialog } from '../cases/account-actions'
import IdActions from '../IdActions'
import type { IdAction } from '../IdActions'
import type { ActionDef } from '../ResourceList'
import { Notice, PageHeader } from '../ui/Layout'
import { Status } from '../ui/Status'
import Tabs from '../ui/Tabs'

type Row = Record<string, any>
const ACTOR_TYPES = ['PERMANENT_DELIVERER', 'FREELANCER', 'FREELANCER_OWNER', 'FREELANCER_SUB', 'RELAY_OPERATOR', 'CLIENT', 'AGENCY_MANAGER', 'BRANCH_MANAGER']
const KYC_STATUS = ['UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'FLAGGED', 'PENDING']
const GO = '/api/v1/admin/tnt-go-freelancer'
const uuid = (name: string, label: string, kind: PickerKind = 'noList', fills?: Record<string, string>) => ({ name, label, kind: 'uuid' as const, required: true, picker: { kind, fills } })
const byAge = (a: Row, b: Row) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()

type Source = { id: 'couriers' | 'relayPoints' | 'clients'; path: string; query: Record<string, string>; actorType: string; actorId: (r: Row) => string; title: (r: Row) => string; subtitle: (r: Row) => string }
const SOURCES: Source[] = [
  { id: 'couriers', path: `${GO}/freelancers`, query: { status: 'PENDING' }, actorType: 'PERMANENT_DELIVERER', actorId: (r) => String(r.coreFreelancerId ?? r.id), title: (r) => r.commercialName ?? '—', subtitle: (r) => r.description ?? '' },
  { id: 'relayPoints', path: `${GO}/relay-points`, query: { status: 'PENDING' }, actorType: 'RELAY_OPERATOR', actorId: (r) => String(r.coreFreelancerId ?? r.coreRelayPointId ?? r.id), title: (r) => r.name ?? '—', subtitle: (r) => [r.ownerFirstName, r.ownerLastName].filter(Boolean).join(' ') || r.ownerEmail || '' },
  { id: 'clients', path: `${GO}/clients`, query: {}, actorType: 'CLIENT', actorId: (r) => String(r.coreClientId ?? r.id), title: (r) => r.user?.fullName ?? r.user?.email ?? '—', subtitle: (r) => r.user?.email ?? '' },
]

/**
 * Les dossiers KYC à traiter : les inscriptions en attente (livreurs, points relais) et les clients arrivent en cartes ;
 * l'identifiant de l'acteur vient de la carte, il n'y a rien à saisir.
 */
function KycQueue() {
  const t = useTranslations('admin.compliance')
  const locale = useLocale()
  const [source, setSource] = useState<Source['id']>('couriers')
  const [counts, setCounts] = useState<Partial<Record<Source['id'], number>>>({})
  return (
    <div className="space-y-5">
      <Tabs value={source} onChange={(v) => setSource(v as Source['id'])} items={SOURCES.map((s) => ({ id: s.id, label: t(`queue.sources.${s.id}`), count: counts[s.id] }))} />
      {SOURCES.map((s) => {
        const decide = (status: string, reason: 'none' | 'required'): Pick<ActionDef<Row>, 'reason' | 'fields' | 'run'> => ({
          reason,
          fields: [{ name: 'actorId', label: t('actorId'), type: 'uuid', picker: { kind: 'actor', fills: { actorType: 'actorType' } }, initial: (r) => s.actorId(r), required: true, hint: t('queue.actorIdHint') }, { name: 'actorType', label: t('actorType'), initial: () => s.actorType, required: true, hint: ACTOR_TYPES.join(' · ') }],
          run: (_r, why, v) => put(`/api/v1/kyc/${v.actorId.trim()}/validate`, { newKycStatus: status, rejectionReason: why || undefined }, { actorType: v.actorType.trim() }),
        })
        const actions: ActionDef<Row>[] = [
          { id: 'verify', label: t('queue.verify'), title: t('queue.verifyTitle'), text: t('queue.verifyText'), confirmLabel: t('queue.verify'), success: t('actorKyc.done'), ...decide('VERIFIED', 'none') },
          { id: 'reject', label: t('queue.reject'), tone: 'danger', title: t('queue.rejectTitle'), text: t('queue.rejectText'), confirmLabel: t('queue.reject'), success: t('actorKyc.done'), ...decide('REJECTED', 'required') },
          { id: 'flag', label: t('queue.flag'), tone: 'danger', title: t('queue.flagTitle'), text: t('queue.flagText'), confirmLabel: t('queue.flag'), success: t('actorKyc.done'), ...decide('FLAGGED', 'required') },
        ]
        return (
          <div key={s.id} hidden={source !== s.id}>
            <CaseBoard<Row>
              path={s.path}
              fixedQuery={s.query}
              paginate
              sort={byAge}
              onLoaded={(rows) => setCounts((c) => (c[s.id] === rows.length ? c : { ...c, [s.id]: rows.length }))}
              actions={actions}
              rowKey={(r) => String(r.id)}
              emptyTitle={t('queue.emptyTitle')}
              emptyText={t('queue.emptyText')}
              caseTitle={(r) => s.title(r)}
              card={(r) => ({
                title: s.title(r),
                subtitle: s.subtitle(r),
                status: r.status,
                since: r.createdAt,
                tone: s.query.status && hoursSince(r.createdAt) > 48 ? 'warn' : 'neutral',
                meta: [
                  { label: t('actorType'), value: t(`actorTypes.${s.actorType}`) },
                  { label: t('queue.submitted'), value: formatDateTime(r.createdAt, locale) },
                ],
              })}
              summary={(r) => [
                { label: t('actorType'), value: t(`actorTypes.${s.actorType}`) },
                { label: t('queue.account'), value: <Status value={r.status} /> },
                { label: t('queue.submitted'), value: formatDateTime(r.createdAt, locale) },
              ]}
            />
          </div>
        )
      })}
    </div>
  )
}

export default function Compliance() {
  const t = useTranslations('admin.compliance')
  const [tab, setTab] = useState('kyc')
  const [temp, setTemp] = useState<string>()

  const direct: IdAction[] = [
    {
      id: 'actor-kyc', title: t('actorKyc.title'), text: t('actorKyc.text'), confirmLabel: t('actorKyc.confirm'), success: t('actorKyc.done'),
      fields: [
        uuid('actorId', t('actorId'), 'actor', { actorType: 'actorType' }),
        { name: 'actorType', label: t('actorType'), kind: 'select', required: true, options: ACTOR_TYPES.map((v) => ({ value: v, label: t(`actorTypes.${v}`) })) },
        { name: 'newKycStatus', label: t('newStatus'), kind: 'select', required: true, options: KYC_STATUS.map((v) => ({ value: v, label: t(`kycStatus.${v}`) })) },
        { name: 'rejectionReason', label: t('rejectionReason'), kind: 'textarea', hint: t('rejectionHint') },
      ],
      run: (v) => put(`/api/v1/kyc/${v.actorId}/validate`, { newKycStatus: v.newKycStatus, rejectionReason: v.rejectionReason || undefined }, { actorType: v.actorType }),
    },
    { id: 'tp-approve', title: t('tpApprove.title'), text: t('tpApprove.text'), confirmLabel: t('tpApprove.confirm'), success: t('tpApprove.done'), fields: [uuid('recordId', t('recordId'), 'tpKyc')], run: (v) => post(`/api/v1/tnt-tp/kyc/${v.recordId}/approve`) },
    { id: 'tp-reject', title: t('tpReject.title'), text: t('tpReject.text'), confirmLabel: t('tpReject.confirm'), tone: 'danger', reason: 'required', success: t('tpReject.done'), fields: [uuid('recordId', t('recordId'), 'tpKyc')], run: (v, reason) => post(`/api/v1/tnt-tp/kyc/${v.recordId}/reject`, undefined, { reason }) },
  ]

  const orgField = uuid('orgId', t('orgId'), 'freelancerOrg')
  const orgs: IdAction[] = [
    { id: 'org-basic', title: t('orgBasic.title'), text: t('orgBasic.text'), confirmLabel: t('orgBasic.confirm'), success: t('orgBasic.done'), fields: [orgField], run: (v) => post(`/api/v1/admin/freelancer-orgs/${v.orgId}/kyc/basic/approve`) },
    { id: 'org-full', title: t('orgFull.title'), text: t('orgFull.text'), confirmLabel: t('orgFull.confirm'), success: t('orgFull.done'), fields: [orgField], run: (v) => post(`/api/v1/admin/freelancer-orgs/${v.orgId}/kyc/full/approve`) },
    { id: 'org-reject', title: t('orgReject.title'), text: t('orgReject.text'), confirmLabel: t('orgReject.confirm'), tone: 'danger', reason: 'required', success: t('orgReject.done'), fields: [orgField], run: (v, reason) => post(`/api/v1/admin/freelancer-orgs/${v.orgId}/kyc/reject`, undefined, { reason }) },
    { id: 'org-suspend', title: t('orgSuspend.title'), text: t('orgSuspend.text'), confirmLabel: t('orgSuspend.confirm'), tone: 'danger', reason: 'required', success: t('orgSuspend.done'), fields: [orgField], run: (v, reason) => post(`/api/v1/admin/freelancer-orgs/${v.orgId}/suspend`, undefined, { reason }) },
    { id: 'org-unsuspend', title: t('orgUnsuspend.title'), text: t('orgUnsuspend.text'), confirmLabel: t('orgUnsuspend.confirm'), success: t('orgUnsuspend.done'), fields: [orgField], run: (v) => post(`/api/v1/admin/freelancer-orgs/${v.orgId}/unsuspend`) },
    { id: 'org-blacklist', title: t('orgBlacklist.title'), text: t('orgBlacklist.text'), confirmLabel: t('orgBlacklist.confirm'), tone: 'danger', reason: 'required', success: t('orgBlacklist.done'), fields: [orgField], run: (v, reason) => post(`/api/v1/admin/freelancer-orgs/${v.orgId}/blacklist`, undefined, { reason }) },
  ]

  const accounts: IdAction[] = [
    {
      id: 'mfa', title: t('mfa.title'), text: t('mfa.text'), confirmLabel: t('mfa.confirm'), reason: 'required', success: t('mfa.done'),
      fields: [uuid('userId', t('userId'), 'user'), { name: 'exempt', label: t('mfa.mode'), kind: 'select', required: true, initial: 'true', options: [{ value: 'true', label: t('mfa.grant') }, { value: 'false', label: t('mfa.lift') }] }],
      run: (v, reason) => post(`/api/v1/auth/users/${v.userId}/mfa-exemption`, { exempt: v.exempt === 'true', reason }),
    },
    {
      id: 'reset', title: t('reset.title'), text: t('reset.text'), confirmLabel: t('reset.confirm'), tone: 'danger', success: t('reset.done'),
      fields: [uuid('userId', t('userId'), 'user')],
      run: (v) => post(`/api/v1/auth/users/${v.userId}/reset-password`),
      onResult: (r: any) => {
        const d = r?.data ?? r
        if (d?.temporaryPassword) setTemp(String(d.temporaryPassword))
      },
    },
  ]

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="space-y-6">
        <Tabs value={tab} onChange={setTab} items={[{ id: 'kyc', label: t('tabs.kyc') }, { id: 'orgs', label: t('tabs.orgs') }, { id: 'accounts', label: t('tabs.accounts') }]} />
        <div hidden={tab !== 'kyc'} className="space-y-8">
          <KycQueue />
          <section className="space-y-3 border-t border-adm-hair pt-6">
            <div>
              <h2 className="text-[15px] font-medium text-adm-ink">{t('direct.title')}</h2>
              <p className="mt-1 text-[13px] text-adm-mute">{t('direct.text')}</p>
            </div>
            <IdActions actions={direct} columns={3} />
          </section>
        </div>
        {tab === 'orgs' && (
          <div className="space-y-5">
            <Notice tone="info">{t('orgsNote')}</Notice>
            <IdActions actions={orgs} columns={3} />
          </div>
        )}
        {tab === 'accounts' && (
          <div className="space-y-5">
            <Notice tone="info">{t('accountsNote')}</Notice>
            <IdActions actions={accounts} />
          </div>
        )}
      </div>
      <TempPasswordDialog value={temp} onClose={() => setTemp(undefined)} />
    </>
  )
}
