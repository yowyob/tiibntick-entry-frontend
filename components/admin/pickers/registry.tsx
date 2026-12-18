import { ApiError, get, unwrapList } from '@/lib/admin/client/api'
import { formatDateTime, formatMoney, formatNumber, shortId } from '@/lib/admin/client/format'
import type { PickerContext, PickerDef, PickerFact, PickerItem, PickerKind } from './types'

type Row = Record<string, any>

const GO = '/api/v1/admin/tnt-go-freelancer'
const reg = (tenant?: string) => `/api/v1/tenants/${tenant}/agency-registry`
const pick = (r: Row, ...k: string[]) => k.map((x) => r[x]).find((v) => v !== undefined && v !== null && v !== '')
const dash = '—'

/** N'ajoute le fait que s'il a une valeur : la fiche de survol ne montre jamais de ligne vide. */
function facts(ctx: PickerContext, entries: Array<[string, unknown]>): PickerFact[] {
  return entries.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => ({ label: ctx.t(`facts.${k}`), value: typeof v === 'object' ? (v as any) : String(v) }))
}
const who = (id: unknown) => (id ? shortId(id) : undefined)
const statusOptions = (ctx: PickerContext, values: string[]) => [{ value: '', label: ctx.t('allStatuses') }, ...values.map((v) => ({ value: v, label: ctx.status(v) }))]

async function list(path: string, query: Record<string, string | number | undefined>): Promise<Row[]> {
  return unwrapList<Row>(await get(path, query))
}

/** La liste d'administration quand le Core la sert ; sinon (404) ce qu'on savait proposer sans elle. */
async function preferred(path: string, query: Record<string, string | number | undefined>, toItem: (r: Row) => PickerItem, otherwise: () => Promise<PickerItem[]>): Promise<PickerItem[]> {
  try {
    return (await list(path, query)).map(toItem)
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return otherwise()
    throw err
  }
}
const date = (ctx: PickerContext, value: unknown) => (value ? formatDateTime(value as string, ctx.locale) : undefined)

// ─── Livraisons et annonces ──────────────────────────────────────────────────────────────────
const announcement: PickerDef = {
  label: 'announcement',
  paged: true,
  searchable: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, ['PUBLISHED', 'ASSIGNED', 'COMPLETED', 'CANCELLED', 'DRAFT']) }),
  load: async ({ ctx, page, size, filter, q }) =>
    (await list('/api/v1/admin/announcements', { page, size, q, status: filter || undefined })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(pick(r, 'title') ?? `${r.pickup_city ?? dash} → ${r.delivery_city ?? dash}`),
      subtitle: [r.pickup_city, r.delivery_city].filter(Boolean).join(' → '),
      status: r.status,
      facts: facts(ctx, [
        ['route', [r.pickup_city, r.delivery_city].filter(Boolean).join(' → ')],
        ['urgency', r.urgency],
        ['amount', r.offered_amount != null ? formatMoney(r.offered_amount, r.currency, ctx.locale) : undefined],
        ['pricingMode', r.pricing_mode],
        ['vehicle', r.required_vehicle_type],
        ['payment', r.payment_method],
        ['client', who(r.client_id)],
        ['created', r.created_at ? formatDateTime(r.created_at, ctx.locale) : undefined],
      ]),
    })),
}

const delivery: PickerDef = {
  label: 'delivery',
  paged: true,
  searchable: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, ['CREATED', 'ASSIGNED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']) }),
  load: async ({ ctx, page, size, filter, q }) =>
    (await list('/api/v1/admin/deliveries', { page, size, q, status: filter || undefined })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.tracking_code ?? shortId(r.id)),
      subtitle: [r.pickup_city, r.delivery_city].filter(Boolean).join(' → '),
      status: r.status,
      facts: facts(ctx, [
        ['route', [r.pickup_city, r.delivery_city].filter(Boolean).join(' → ')],
        ['urgency', r.urgency],
        ['amount', r.agreed_amount != null ? formatMoney(r.agreed_amount, r.agreed_currency, ctx.locale) : undefined],
        ['recipient', r.recipient_name],
        ['courier', who(r.delivery_person_id)],
        ['sender', who(r.sender_id)],
        ['created', r.created_at ? formatDateTime(r.created_at, ctx.locale) : undefined],
      ]),
    })),
}

// ─── Personnes ──────────────────────────────────────────────────────────────────────────────
const freelancerItem = (ctx: PickerContext, r: Row, idOf: (r: Row) => string = (x) => String(x.id)): PickerItem => ({
  id: idOf(r),
  title: String(r.commercialName ?? shortId(r.id)),
  subtitle: r.description,
  status: r.status,
  meta: { actorType: 'PERMANENT_DELIVERER' },
  facts: facts(ctx, [
    ['availability', r.availabilityStatus],
    ['rating', r.rating ? formatNumber(r.rating, ctx.locale, 1) : undefined],
    ['deliveries', r.totalDeliveries != null ? formatNumber(r.totalDeliveries, ctx.locale) : undefined],
    ['failed', r.failedDeliveries != null ? formatNumber(r.failedDeliveries, ctx.locale) : undefined],
    ['remaining', r.remainingDeliveries != null ? formatNumber(r.remainingDeliveries, ctx.locale) : undefined],
    ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined],
  ]),
})
const clientItem = (ctx: PickerContext, r: Row, idOf: (r: Row) => string = (x) => String(x.id)): PickerItem => ({
  id: idOf(r),
  title: String(r.user?.fullName ?? r.user?.email ?? `${ctx.t('kinds.client')} ${shortId(r.id)}`),
  subtitle: r.user?.email,
  status: r.status,
  meta: { actorType: 'CLIENT' },
  facts: facts(ctx, [
    ['loyalty', r.loyaltyStatus],
    ['orders', r.totalOrders != null ? formatNumber(r.totalOrders, ctx.locale) : undefined],
    ['rating', r.rating ? formatNumber(r.rating, ctx.locale, 1) : undefined],
    ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined],
  ]),
})
const relayItem = (ctx: PickerContext, r: Row, idOf: (r: Row) => string = (x) => String(x.id)): PickerItem => ({
  id: idOf(r),
  title: String(r.name ?? shortId(r.id)),
  subtitle: [r.ownerFirstName, r.ownerLastName].filter(Boolean).join(' ') || r.ownerEmail,
  status: r.status,
  meta: { actorType: 'RELAY_OPERATOR' },
  facts: facts(ctx, [
    ['capacity', r.parcelCapacity ? `${formatNumber(r.parcelsHeld ?? 0, ctx.locale)} / ${formatNumber(r.parcelCapacity, ctx.locale)}` : undefined],
    ['deposits', r.totalDeposits != null ? formatNumber(r.totalDeposits, ctx.locale) : undefined],
    ['rating', r.rating ? formatNumber(r.rating, ctx.locale, 1) : undefined],
    ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined],
  ]),
})

const PROFILE_STATUS = ['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED', 'REVOKED']
const freelancer: PickerDef = {
  label: 'freelancer',
  paged: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, PROFILE_STATUS) }),
  load: async ({ ctx, page, size, filter }) => (await list(`${GO}/freelancers`, { page, size, status: filter || undefined })).map((r) => freelancerItem(ctx, r)),
}
const client: PickerDef = {
  label: 'client',
  paged: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, ['ACTIVE', 'SUSPENDED', 'REVOKED']) }),
  load: async ({ ctx, page, size, filter }) => (await list(`${GO}/clients`, { page, size, status: filter || undefined })).map((r) => clientItem(ctx, r)),
}
const relayPoint: PickerDef = {
  label: 'relayPoint',
  paged: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, PROFILE_STATUS) }),
  load: async ({ ctx, page, size, filter }) => (await list(`${GO}/relay-points`, { page, size, status: filter || undefined })).map((r) => relayItem(ctx, r)),
}

/** Les comptes (identifiant utilisateur du Kernel) de tous ceux que l'annuaire Go connaît : livreurs et clients. */
const goAccounts = async (ctx: PickerContext, page: number, size: number) => {
  const [freelancers, clients] = await Promise.all([list(`${GO}/freelancers`, { page, size }), list(`${GO}/clients`, { page, size })])
  const account = (r: Row, base: PickerItem, kind: string) => ({ ...base, subtitle: ctx.t(kind), facts: [...facts(ctx, [['profile', who(r.id)]]), ...base.facts] })
  return [
    ...freelancers.filter((r) => r.coreUserId).map((r) => account(r, freelancerItem(ctx, r, (x) => String(x.coreUserId)), 'kinds.freelancer')),
    ...clients.filter((r) => r.coreUserId).map((r) => account(r, clientItem(ctx, r, (x) => String(x.coreUserId)), 'kinds.client')),
  ]
}
const user: PickerDef = {
  label: 'user',
  paged: true,
  searchable: true,
  load: ({ ctx, page, size, q }) =>
    preferred('/api/v1/admin/users', { page, size, q }, (r) => ({
      id: String(r.id),
      title: String(r.name || r.email || shortId(r.id)),
      subtitle: r.email,
      facts: facts(ctx, [['email', r.email]]),
    }), () => goAccounts(ctx, page, size)),
}

/** L'identifiant d'acteur du Core (KYC) : il diffère de l'identifiant du profil Go, la carte porte le bon. */
const actor: PickerDef = {
  label: 'actor',
  paged: true,
  filter: (ctx) => ({ key: 'who', label: ctx.t('filters.who'), initial: 'freelancers', options: [{ value: 'freelancers', label: ctx.t('kinds.freelancers') }, { value: 'relayPoints', label: ctx.t('kinds.relayPoints') }, { value: 'clients', label: ctx.t('kinds.clients') }] }),
  load: async ({ ctx, page, size, filter }) => {
    if (filter === 'relayPoints') return (await list(`${GO}/relay-points`, { page, size })).map((r) => relayItem(ctx, r, (x) => String(x.coreFreelancerId ?? x.coreRelayPointId ?? x.id)))
    if (filter === 'clients') return (await list(`${GO}/clients`, { page, size })).map((r) => clientItem(ctx, r, (x) => String(x.coreClientId ?? x.id)))
    return (await list(`${GO}/freelancers`, { page, size })).map((r) => freelancerItem(ctx, r, (x) => String(x.coreFreelancerId ?? x.id)))
  },
}

// ─── Litiges, incidents, avis ───────────────────────────────────────────────────────────────
const INCIDENT_STATUS = ['PENDING_AGENCY_ASSIGNMENT', 'AGENCY_HANDLING', 'ESCALATED', 'PENDING_CONFIRMATION', 'AWAITING_HANDOVER', 'AUTO_RESOLUTION_FAILED', 'REPORTED', 'TRIAGED', 'RESOLVED', 'CLOSED', 'CANCELLED']
const incident: PickerDef = {
  label: 'incident',
  paged: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), initial: 'PENDING_AGENCY_ASSIGNMENT', options: INCIDENT_STATUS.map((v) => ({ value: v, label: ctx.status(v) })) }),
  load: async ({ ctx, page, size, filter }) =>
    (await list('/api/v1/incidents', { tenantId: ctx.tenantId, status: filter || undefined, page, size })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(pick(r, 'referenceCode', 'reference') ?? shortId(r.id)),
      subtitle: String(pick(r, 'type', 'category') ?? '').replace(/_/g, ' '),
      status: r.status,
      facts: facts(ctx, [
        ['type', String(r.type ?? '').replace(/_/g, ' ')],
        ['severity', r.severity],
        ['blocking', r.blocking === undefined ? undefined : ctx.t(r.blocking ? 'yes' : 'no')],
        ['tracking', r.trackingCode],
        ['description', r.description],
        ['reported', pick(r, 'reportedAt', 'createdAt') ? formatDateTime(pick(r, 'reportedAt', 'createdAt'), ctx.locale) : undefined],
      ]),
    })),
}

const DISPUTE_STATUS = ['OPEN', 'UNDER_REVIEW', 'MEDIATION', 'ESCALATED', 'PENDING_COMPENSATION', 'RESOLVED', 'CLOSED']
const dispute: PickerDef = {
  label: 'dispute',
  paged: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, DISPUTE_STATUS) }),
  load: async ({ ctx, page, size, filter }) =>
    (await list('/api/v1/disputes', { status: filter || undefined, page, size })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(pick(r, 'reference', 'referenceCode') ?? shortId(r.id)),
      subtitle: String(pick(r, 'cause', 'category') ?? ''),
      status: r.status,
      facts: facts(ctx, [
        ['category', r.category],
        ['priority', r.priority],
        ['claimant', who(r.claimantId)],
        ['respondent', who(r.respondentId)],
        ['tracking', r.trackingCode],
        ['evidence', r.evidenceCount],
        ['deadline', r.deadline ? formatDateTime(r.deadline, ctx.locale) : undefined],
        ['filed', pick(r, 'filedAt', 'createdAt') ? formatDateTime(pick(r, 'filedAt', 'createdAt'), ctx.locale) : undefined],
      ]),
    })),
}

/** Les notes de tous les espaces, filtrables par personne évaluée ; un Core plus ancien ne les liste que par personne. */
const rating: PickerDef = {
  label: 'rating',
  paged: true,
  searchable: true,
  scope: { kind: 'actor', label: 'ratedParty', optional: true },
  load: ({ ctx, page, size, q, scopeId }) => {
    const item = (r: Row): PickerItem => ({
      id: String(r.id),
      title: `${formatNumber(r.score, ctx.locale, 1)} / 5`,
      subtitle: r.comment,
      facts: facts(ctx, [
        ['comment', r.comment],
        ['rater', who(pick(r, 'rater_actor_id', 'raterActorId'))],
        ['person', who(pick(r, 'rated_third_party_id', 'ratedThirdPartyId'))],
        ['mission', who(pick(r, 'mission_id', 'missionId'))],
        ['tenant', who(r.tenant_id)],
        ['created', date(ctx, pick(r, 'created_at', 'createdAt'))],
      ]),
    })
    return preferred('/api/v1/admin/ratings', { page, size, q, ratedId: scopeId }, item, async () => (scopeId && page === 0 ? (await list(`/api/v1/tnt-tp/ratings/${scopeId}`, {})).map(item) : []))
  },
}

// ─── Agences ────────────────────────────────────────────────────────────────────────────────
const agency: PickerDef = {
  label: 'agency',
  load: async ({ ctx }) =>
    (await list(`${reg(ctx.tenantId)}/agencies`, {})).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.name ?? r.agencyCode ?? shortId(r.id)),
      subtitle: [r.agencyCode, r.type].filter(Boolean).join(' · '),
      status: r.status,
      facts: facts(ctx, [
        ['code', r.agencyCode],
        ['type', r.type],
        ['email', r.contactEmail],
        ['phone', r.contactPhone],
        ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined],
      ]),
    })),
}
const agencyChild = (label: string, sub: string, toItem: (ctx: PickerContext, r: Row) => PickerItem): PickerDef & { toItem: (ctx: PickerContext, r: Row) => PickerItem } => ({
  toItem,
  label,
  scope: { kind: 'agency', label: 'agency' },
  load: async ({ ctx, scopeId }) => (scopeId ? (await list(`${reg(ctx.tenantId)}/agencies/${scopeId}/${sub}`, {})).map((r) => toItem(ctx, r)) : []),
})
const intake = agencyChild('intake', 'intake-requests', (ctx, r) => ({
  id: String(r.id),
  title: `${r.senderName ?? dash} → ${r.recipientName ?? dash}`,
  subtitle: r.referenceCode,
  status: r.status,
  facts: facts(ctx, [['address', r.deliveryAddress], ['mode', r.deliveryMode], ['tracking', r.trackingCode], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
}))
const deliverer = agencyChild('deliverer', 'deliverers', (ctx, r) => ({
  id: String(r.id),
  title: String(r.phone ?? shortId(r.id)),
  subtitle: r.actorId ? `${ctx.t('facts.actor')} ${shortId(r.actorId)}` : undefined,
  status: r.status,
  facts: facts(ctx, [['phone', r.phone], ['branch', who(r.branchId)], ['joined', r.joinedAt ? formatDateTime(r.joinedAt, ctx.locale) : undefined], ['suspended', r.suspendedAt ? formatDateTime(r.suspendedAt, ctx.locale) : undefined]]),
}))
/** Le livreur comme acteur (celui que prennent les incidents et les missions) plutôt que comme fiche d'agence. */
const driver: PickerDef = {
  label: 'driver',
  scope: { kind: 'agency', label: 'agency' },
  load: async ({ ctx, scopeId }) => (scopeId ? (await list(`${reg(ctx.tenantId)}/agencies/${scopeId}/deliverers`, {})).map((r) => ({ ...deliverer.toItem(ctx, r), id: String(r.actorId ?? r.id) })) : []),
}
const staff = agencyChild('staff', 'staff', (ctx, r) => ({
  id: String(r.id),
  title: String(r.fullName ?? shortId(r.id)),
  subtitle: r.role,
  status: r.status,
  facts: facts(ctx, [['role', r.role], ['email', r.email], ['phone', r.phone], ['joined', r.joinedAt ? formatDateTime(r.joinedAt, ctx.locale) : undefined]]),
}))
const hub = agencyChild('hub', 'hubs', (ctx, r) => ({
  id: String(r.id),
  title: String(pick(r, 'name', 'code') ?? shortId(r.id)),
  subtitle: pick(r, 'city', 'type'),
  status: pick(r, 'status', 'operatingStatus'),
  facts: facts(ctx, [['code', r.code], ['type', r.type], ['city', r.city], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
}))

const vehicle = agencyChild('vehicle', 'vehicles', (ctx, r) => ({
  id: String(r.id),
  title: String(pick(r, 'licensePlate') ?? shortId(r.id)),
  subtitle: [r.brand, r.model].filter(Boolean).join(' '),
  status: r.status,
  facts: facts(ctx, [['type', r.vehicleType], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
}))
const branch = agencyChild('branch', 'branches', (ctx, r) => ({
  id: String(r.id),
  title: String(pick(r, 'name', 'code') ?? shortId(r.id)),
  subtitle: r.address?.city,
  status: r.status,
  facts: facts(ctx, [['code', r.code], ['city', r.address?.city], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
}))
/** Le hub du cœur (celui des routes d'agrément) : l'agence le désigne par `coreHubId`. */
const coreHub: PickerDef = {
  label: 'coreHub',
  scope: { kind: 'agency', label: 'agency' },
  load: async ({ ctx, scopeId }) => (scopeId ? (await list(`${reg(ctx.tenantId)}/agencies/${scopeId}/hubs`, {})).filter((r) => r.coreHubId).map((r) => ({ ...hub.toItem(ctx, r), id: String(r.coreHubId) })) : []),
}

// ─── Espaces et rôles ───────────────────────────────────────────────────────────────────────
/** Sans liste d'espaces : celui de la session, puis ceux qui portent les annonces. */
const knownTenants = async (ctx: PickerContext) => {
    const seen = new Map<string, number>()
    if (ctx.tenantId) seen.set(ctx.tenantId, 0)
    try {
      for (const r of await list('/api/v1/admin/announcements', { page: 0, size: 100 })) if (r.tenant_id) seen.set(String(r.tenant_id), (seen.get(String(r.tenant_id)) ?? 0) + 1)
    } catch {
      /* la liste des annonces est facultative ici */
    }
    return [...seen.entries()].map<PickerItem>(([id, n]) => ({
      id,
      title: id === ctx.tenantId ? ctx.t('tenantMine') : shortId(id),
      subtitle: id === ctx.tenantId ? shortId(id) : undefined,
      facts: facts(ctx, [['announcements', n > 0 ? n : undefined], ['source', ctx.t(id === ctx.tenantId ? 'tenantSessionSource' : 'tenantAnnouncementSource')]]),
    }))
}
const tenant: PickerDef = {
  label: 'tenant',
  paged: true,
  searchable: true,
  load: ({ ctx, page, size, q }) =>
    preferred('/api/v1/admin/tenants', { page, size, q }, (r) => ({
      id: String(r.id),
      title: String(r.id === ctx.tenantId ? ctx.t('tenantMine') : r.name || shortId(r.id)),
      subtitle: r.name && r.id !== ctx.tenantId ? shortId(r.id) : r.name,
      facts: facts(ctx, [['name', r.name]]),
    }), () => (page === 0 ? knownTenants(ctx) : Promise.resolve([]))),
}

const role: PickerDef = {
  label: 'role',
  load: async ({ ctx }) =>
    (await list('/api/v1/admin/roles', {})).map<PickerItem>((r) => ({
      id: String(r.id ?? r.code),
      title: String(r.name ?? r.code),
      subtitle: r.code,
      facts: facts(ctx, [['code', r.code], ['scope', r.scopeType], ['tenant', who(r.tenantId)], ['permissions', Array.isArray(r.permissions) ? r.permissions.length : undefined]]),
    })),
}

// ─── Place de marché (routes d'administration, spec 7.3 ter) ────────────────────────────────
const M = '/api/v1/admin/market'
const listing: PickerDef = {
  label: 'listing',
  load: async ({ ctx }) =>
    (await list(`${M}/listings/pending-moderation`, {})).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.displayName ?? shortId(r.id)),
      subtitle: r.tagline,
      status: r.status,
      facts: facts(ctx, [['providerType', r.providerType], ['cities', Array.isArray(r.cities) ? r.cities.join(', ') : undefined], ['email', r.contactEmail], ['phone', r.contactPhone], ['rating', r.totalReviews ? `${formatNumber(r.averageRating, ctx.locale, 1)} (${r.totalReviews})` : undefined], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
    })),
}
const review: PickerDef = {
  label: 'review',
  load: async ({ ctx }) =>
    (await list(`${M}/reviews/pending`, {})).map<PickerItem>((r) => ({
      id: String(r.id),
      title: `${r.overall ?? dash} / 5`,
      subtitle: r.comment,
      status: r.status,
      facts: facts(ctx, [['comment', r.comment], ['client', who(r.clientId)], ['provider', who(r.providerId)], ['order', who(r.orderId)], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
    })),
}
const campaign: PickerDef = {
  label: 'campaign',
  load: async ({ ctx }) =>
    (await list(`${M}/campaigns`, {})).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.name ?? shortId(r.id)),
      subtitle: r.promoCode,
      status: r.status,
      facts: facts(ctx, [['type', r.type], ['discount', r.discountValue != null ? `${r.discountValue} ${r.discountType ?? ''}` : undefined], ['usage', r.maxUsage ? `${r.usageCount ?? 0} / ${r.maxUsage}` : undefined], ['start', r.startDate ? formatDateTime(r.startDate, ctx.locale) : undefined], ['end', r.endDate ? formatDateTime(r.endDate, ctx.locale) : undefined]]),
    })),
}
const ORDER_STATUS = ['DRAFT', 'CONFIRMED', 'PAID', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUND_REQUESTED', 'REFUNDED']
const order: PickerDef = {
  label: 'order',
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), initial: 'CONFIRMED', options: ORDER_STATUS.map((v) => ({ value: v, label: ctx.status(v) })) }),
  load: async ({ ctx, filter }) =>
    (await list(`${M}/orders/by-status/${filter || 'CONFIRMED'}`, {})).map<PickerItem>((r) => ({
      id: String(r.id),
      title: `${r.pickupCity ?? dash} → ${r.deliveryCity ?? dash}`,
      subtitle: r.transactionRef,
      status: r.status,
      facts: facts(ctx, [['amount', r.totalAmountXaf != null ? formatMoney(r.totalAmountXaf, 'XAF', ctx.locale) : undefined], ['weight', r.weightKg != null ? `${r.weightKg} kg` : undefined], ['payment', r.paymentMethod], ['client', who(r.clientId)], ['provider', who(r.providerId)], ['created', r.createdAt ? formatDateTime(r.createdAt, ctx.locale) : undefined]]),
    })),
}
/** Sans liste de prestataires : ceux que la file de modération fait connaître. */
const moderatedProviders = async (ctx: PickerContext) => {
    const out = new Map<string, PickerItem>()
    for (const r of await list(`${M}/listings/pending-moderation`, {})) {
      if (!r.providerId || out.has(String(r.providerId))) continue
      out.set(String(r.providerId), { id: String(r.providerId), title: String(r.displayName ?? shortId(r.providerId)), subtitle: r.providerType, status: r.status, facts: facts(ctx, [['providerType', r.providerType], ['cities', Array.isArray(r.cities) ? r.cities.join(', ') : undefined], ['email', r.contactEmail]]) })
    }
    return [...out.values()]
}
const provider: PickerDef = {
  label: 'provider',
  paged: true,
  searchable: true,
  load: ({ ctx, page, size, q }) =>
    preferred(`${M}/providers`, { page, size, q }, (r) => ({
      id: String(r.provider_id),
      title: String(r.display_name ?? shortId(r.provider_id)),
      subtitle: r.provider_type,
      status: r.status,
      facts: facts(ctx, [['email', r.contact_email], ['phone', r.contact_phone], ['rating', r.total_reviews ? `${formatNumber(r.average_rating, ctx.locale, 1)} (${r.total_reviews})` : undefined], ['created', date(ctx, r.created_at)]]),
    }), () => (page === 0 ? moderatedProviders(ctx) : Promise.resolve([]))),
}

// ─── Géographie, rôles attribués, organisations et pièces KYC ────────────────────────────────
const geoHub: PickerDef = {
  label: 'geoHub',
  paged: true,
  searchable: true,
  load: async ({ ctx, page, size, q }) =>
    (await list('/api/v1/admin/geo/hubs', { page, size, q })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.name ?? shortId(r.id)),
      subtitle: r.city_code,
      status: r.status,
      meta: { tenantId: String(r.tenant_id ?? '') },
      facts: facts(ctx, [['city', r.city_code], ['capacity', r.capacity_slots != null ? `${r.current_occupancy ?? 0} / ${r.capacity_slots}` : undefined], ['tenant', who(r.tenant_id)], ['created', date(ctx, r.created_at)]]),
    })),
}
const poi: PickerDef = {
  label: 'poi',
  paged: true,
  searchable: true,
  load: async ({ ctx, page, size, q }) =>
    (await list('/api/v1/admin/geo/pois', { page, size, q })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.name ?? shortId(r.id)),
      subtitle: [r.type, r.city_code].filter(Boolean).join(' · '),
      meta: { tenantId: String(r.tenant_id ?? '') },
      facts: facts(ctx, [['description', r.description], ['position', r.latitude != null ? `${r.latitude}, ${r.longitude}` : undefined], ['verified', r.verified === undefined || r.verified === null ? undefined : ctx.t(r.verified ? 'yes' : 'no')], ['tenant', who(r.tenant_id)], ['created', date(ctx, r.created_at)]]),
    })),
}
const assignment: PickerDef = {
  label: 'assignment',
  paged: true,
  load: async ({ ctx, page, size }) =>
    (await list('/api/v1/admin/roles/assignments', { page, size })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: String(r.role_name ?? r.role_code ?? shortId(r.id)),
      subtitle: `${ctx.t('facts.user')} ${shortId(r.user_id)}`,
      meta: { tenantId: String(r.tenant_id ?? '') },
      facts: facts(ctx, [['role', r.role_code], ['user', who(r.user_id)], ['tenant', who(r.tenant_id)], ['scope', r.scope_type], ['created', date(ctx, r.created_at)]]),
    })),
}
/** Les décisions sur une organisation s'appliquent à l'espace de la session : on ne propose que les siennes. */
const freelancerOrg: PickerDef = {
  label: 'freelancerOrg',
  paged: true,
  searchable: true,
  load: async ({ ctx, page, size, q }) =>
    (await list('/api/v1/admin/freelancer-orgs', { page, size, q, tenantId: ctx.tenantId })).map<PickerItem>((r) => ({
      id: String(r.organization_id ?? r.id),
      title: String(r.trade_name ?? shortId(r.id)),
      subtitle: r.tax_id,
      status: r.registration_status,
      facts: facts(ctx, [['kycLevel', r.kyc_level], ['trust', r.trust_score], ['taxId', r.tax_id], ['owner', who(r.owner_actor_id)], ['created', date(ctx, r.created_at)]]),
    })),
}
const tpKyc: PickerDef = {
  label: 'tpKyc',
  paged: true,
  searchable: true,
  filter: (ctx) => ({ key: 'status', label: ctx.t('filters.status'), options: statusOptions(ctx, ['PENDING', 'APPROVED', 'REJECTED']) }),
  load: async ({ ctx, page, size, filter, q }) =>
    (await list('/api/v1/tnt-tp/kyc', { page, size, q, status: filter || undefined })).map<PickerItem>((r) => ({
      id: String(r.id),
      title: [r.document_type, r.document_number].filter(Boolean).join(' · ') || shortId(r.id),
      subtitle: r.rejection_reason,
      status: r.status,
      facts: facts(ctx, [['person', who(r.third_party_id)], ['expires', date(ctx, r.document_expiry_date)], ['submitted', date(ctx, r.submitted_at)], ['reviewed', date(ctx, r.reviewed_at)]]),
    })),
}

/** Pas de liste côté Core : le bouton explique pourquoi au lieu de rester muet. */
const noList: PickerDef = { label: 'noList', load: async () => [] }

export const PICKERS: Record<PickerKind, PickerDef> = {
  announcement, delivery, freelancer, client, relayPoint, user, actor, incident, dispute, rating, agency,
  intake, deliverer, driver, staff, hub, vehicle, branch, coreHub, tenant, role, listing, review, order, campaign, provider,
  geoHub, poi, assignment, freelancerOrg, tpKyc, noList,
}
