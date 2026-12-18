'use client'

import { Flag } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { ApiError, get, post, unwrap } from '@/lib/admin/client/api'
import { formatDateTime, formatNumber } from '@/lib/admin/client/format'
import { useQuery } from '@/lib/admin/client/use-query'
import CaseBoard from '../cases/CaseBoard'
import ConversationReader from '../chat/ConversationReader'
import UserName from '../chat/UserName'
import ResourceList from '../ResourceList'
import type { ActionDef, FilterDef } from '../ResourceList'
import { DescriptionList, Notice, PageHeader, Stat, StatRow } from '../ui/Layout'
import { Id } from '../ui/Misc'
import { AsyncBlock, SkeletonStats } from '../ui/States'
import { Status } from '../ui/Status'
import type { Tone } from '../ui/Status'
import Tabs from '../ui/Tabs'

type Row = Record<string, any>
const BASE = '/api/v1/admin/chat'
const REPORT_STATUS = ['OPEN', 'RESOLVED', 'DISMISSED']
const CONVERSATION_STATUS = ['OPEN', 'CLOSED']
const REPORT_TONE: Record<string, Tone> = { OPEN: 'warn', RESOLVED: 'ok', DISMISSED: 'neutral' }
const CONVERSATION_TONE: Record<string, Tone> = { OPEN: 'ok', CLOSED: 'neutral' }

export default function Chat() {
  const t = useTranslations('admin.chat')
  const locale = useLocale()
  const [tab, setTab] = useState('reports')
  // Les chiffres suivent les décisions : `version` les relit après chacune.
  const [version, setVersion] = useState(0)
  const stats = useQuery(async () => unwrap<Row>(await get(`${BASE}/stats`)), [version])
  const changed = () => setVersion((v) => v + 1)
  const n = (value: unknown) => formatNumber(Number(value ?? 0), locale)
  // Un Core antérieur au module de chat n'a pas ces routes : on le dit, plutôt que d'empiler des erreurs.
  const unavailable = stats.error instanceof ApiError && stats.error.status === 404

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      {unavailable ? (
        <Notice tone="warn">
          {t('unavailable')}{' '}
          <Link href={`/${locale}/admin/moderation`} className="font-medium underline underline-offset-2">
            {t('unavailableLink')}
          </Link>
        </Notice>
      ) : (
        <div className="space-y-5">
          <AsyncBlock query={stats} skeleton={<SkeletonStats />}>
            {(s) => (
              <StatRow>
                <Stat index={0} label={t('stats.reports')} value={n(s.open_reports)} accent={!!s.open_reports} hint={t('stats.reportsHint')} />
                <Stat index={1} label={t('stats.conversations')} value={n(s.conversations)} hint={t('stats.conversationsHint', { open: Number(s.open_conversations ?? 0), closed: Number(s.closed_conversations ?? 0) })} />
                <Stat index={2} label={t('stats.messages')} value={n(s.messages)} hint={t('stats.messagesHint', { n: Number(s.messages_last_24h ?? 0) })} />
                <Stat index={3} label={t('stats.removed')} value={n(s.removed_messages)} />
              </StatRow>
            )}
          </AsyncBlock>
          <Tabs
            items={[
              { id: 'reports', label: t('tabs.reports'), count: stats.data ? Number(stats.data.open_reports ?? 0) : undefined },
              { id: 'conversations', label: t('tabs.conversations') },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'reports' ? <Reports onChanged={changed} /> : <Conversations onChanged={changed} />}
        </div>
      )}
    </>
  )
}

function Reports({ onChanged }: { onChanged: () => void }) {
  const t = useTranslations('admin.chat.reports')
  const locale = useLocale()
  const label = (v: string) => t(`status.${v}`)
  const status = (v: unknown) => <Status value={v} label={REPORT_STATUS.includes(String(v)) ? label(String(v)) : undefined} tone={REPORT_TONE[String(v)]} />
  const filters: FilterDef[] = [{ key: 'status', label: t('filter'), type: 'select', initial: 'OPEN', options: [...REPORT_STATUS.map((v) => ({ value: v, label: label(v) })), { value: '', label: t('all') }] }]
  const decide = (removeMessage: boolean) => async (r: Row, reason: string) => {
    await post(`${BASE}/reports/${r.id}/resolve`, undefined, { removeMessage, reason })
    onChanged()
  }
  const actions: ActionDef<Row>[] = [
    { id: 'dismiss', label: t('actions.dismiss'), show: (r) => r.status === 'OPEN', title: t('actions.dismissTitle'), text: t('actions.dismissText'), confirmLabel: t('actions.dismiss'), success: t('actions.dismissDone'), reason: 'required', run: decide(false) },
    { id: 'remove', label: t('actions.remove'), tone: 'danger', show: (r) => r.status === 'OPEN', title: t('actions.removeTitle'), text: t('actions.removeText'), confirmLabel: t('actions.remove'), success: t('actions.removeDone'), reason: 'required', run: decide(true) },
  ]
  return (
    <CaseBoard<Row>
      path={`${BASE}/reports`}
      serverSearch
      paginate
      filters={filters}
      actions={actions}
      rowKey={(r) => String(r.id)}
      emptyTitle={t('emptyTitle')}
      emptyText={t('emptyText')}
      drawerWidth="max-w-2xl"
      caseTitle={(r) => r.reason ?? t('detail')}
      card={(r) => ({
        title: r.reason ?? t('detail'),
        status: r.status,
        statusLabel: REPORT_STATUS.includes(String(r.status)) ? label(String(r.status)) : undefined,
        since: r.created_at,
        tone: r.status === 'OPEN' ? 'warn' : 'neutral',
        meta: [
          { label: t('reporter'), value: <UserName id={r.reporter_id} /> },
          { label: t('author'), value: <UserName id={r.message_sender_id} /> },
        ],
      })}
      summary={(r) => [
        { label: t('filter'), value: status(r.status) },
        { label: t('reason'), value: r.reason },
        { label: t('reporter'), value: <UserName id={r.reporter_id} /> },
        { label: t('author'), value: <UserName id={r.message_sender_id} /> },
        { label: t('filed'), value: formatDateTime(r.created_at, locale) },
        ...(r.resolved_at ? [{ label: t('resolved'), value: [formatDateTime(r.resolved_at, locale), r.resolution].filter(Boolean).join(' · ') }] : []),
      ]}
      caseBody={(r) => <ConversationReader key={String(r.id)} conversationId={String(r.conversation_id)} highlight={String(r.message_id)} onRemoved={onChanged} />}
    />
  )
}

function Conversations({ onChanged }: { onChanged: () => void }) {
  const t = useTranslations('admin.chat.conversations')
  const locale = useLocale()
  const label = (v: string) => t(`status.${v}`)
  const status = (v: unknown) => <Status value={v} label={CONVERSATION_STATUS.includes(String(v)) ? label(String(v)) : undefined} tone={CONVERSATION_TONE[String(v)]} />
  const context = (v: unknown) => (t.has(`contexts.${v}`) ? t(`contexts.${v}`) : String(v ?? '—'))
  const filters: FilterDef[] = [
    { key: 'status', label: t('filters.status'), type: 'select', options: [{ value: '', label: t('filters.all') }, ...CONVERSATION_STATUS.map((v) => ({ value: v, label: label(v) }))] },
    { key: 'userId', label: t('filters.participant'), type: 'uuid', picker: 'user' },
    { key: 'contextId', label: t('filters.announcement'), type: 'uuid', picker: 'announcement' },
  ]
  const change = (verb: 'close' | 'reopen') => async (r: Row, reason: string) => {
    await post(`${BASE}/conversations/${r.id}/${verb}`, undefined, { reason })
    onChanged()
  }
  const actions: ActionDef<Row>[] = [
    { id: 'close', label: t('actions.close'), tone: 'danger', show: (r) => r.status === 'OPEN', title: t('actions.closeTitle'), text: t('actions.closeText'), confirmLabel: t('actions.close'), success: t('actions.closeDone'), reason: 'required', run: change('close') },
    { id: 'reopen', label: t('actions.reopen'), show: (r) => r.status === 'CLOSED', title: t('actions.reopenTitle'), text: t('actions.reopenText'), confirmLabel: t('actions.reopen'), success: t('actions.reopenDone'), reason: 'required', run: change('reopen') },
  ]
  return (
    <ResourceList<Row>
      path={`${BASE}/conversations`}
      serverSearch
      filters={filters}
      actions={actions}
      title={t('listTitle')}
      description={t('searchHint')}
      rowKey={(r) => String(r.id)}
      detailTitle={(r) => context(r.context_type)}
      detail={(r) => (
        <div className="space-y-6">
          <DescriptionList
            items={[
              { label: t('cols.status'), value: status(r.status) },
              { label: t('cols.context'), value: context(r.context_type) },
              { label: t('contextId'), value: <Id value={r.context_id} full /> },
              { label: t('thread'), value: <UserName id={r.thread_id} /> },
              { label: t('cols.messages'), value: r.message_count },
              { label: t('cols.reports'), value: r.open_reports },
              { label: t('created'), value: formatDateTime(r.created_at, locale) },
              { label: t('cols.activity'), value: formatDateTime(r.last_message_at, locale) },
            ]}
          />
          <ConversationReader key={String(r.id)} conversationId={String(r.id)} onRemoved={onChanged} />
        </div>
      )}
      columns={[
        { key: 'context', header: t('cols.context'), cell: (r) => <span className="font-medium">{context(r.context_type)}</span> },
        { key: 'subject', header: t('contextId'), hideBelow: 'lg', cell: (r) => <Id value={r.context_id} /> },
        { key: 'thread', header: t('thread'), hideBelow: 'md', cell: (r) => <UserName id={r.thread_id} /> },
        { key: 'status', header: t('cols.status'), cell: (r) => status(r.status) },
        { key: 'messages', header: t('cols.messages'), align: 'right', cell: (r) => <span className="tnum">{r.message_count ?? 0}</span> },
        {
          key: 'reports',
          header: t('cols.reports'),
          align: 'right',
          cell: (r) =>
            r.open_reports ? (
              <span className="tnum inline-flex items-center gap-1 text-adm-warn">
                <Flag size={12} aria-hidden /> {r.open_reports}
              </span>
            ) : (
              <span className="text-adm-faint">—</span>
            ),
        },
        { key: 'activity', header: t('cols.activity'), hideBelow: 'lg', cell: (r) => <span className="text-adm-mute">{formatDateTime(r.last_message_at ?? r.created_at, locale)}</span> },
      ]}
    />
  )
}
