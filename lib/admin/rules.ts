/**
 * Règles réglables par l'administrateur (colis, changement de lieu, remise) : champs, bornes du Core et contrôles de saisie.
 * Les bornes reprennent celles que le Core impose (ParcelRulesService, HandoverRulesService) : le formulaire les montre
 * avant l'envoi, mais c'est toujours le Core qui tranche (un `400` est affiché tel quel).
 */

export type RuleField =
  | { key: string; type: 'int'; min: number; max: number }
  | { key: string; type: 'decimal'; min: number; max: number; decimals: number }
  | { key: string; type: 'select'; options: string[]; /** Oui/non : saisie 'true' | 'false', envoyée au Core en booléen. */ boolean?: boolean }

/** Un problème de saisie : un code (texte traduit côté écran) et ses paramètres. */
export type RuleProblem = { code: 'required' | 'integer' | 'number' | 'range' | 'decimals' | 'order' | 'alert'; params?: Record<string, number> }

export type Draft = Record<string, string>

/** Motif obligatoire des décisions d'administration : 3 à 500 caractères (le Core répond 400 sinon). */
export const REASON_MIN = 3
export const REASON_MAX = 500

export function reasonLength(text: string): number {
  return text.trim().length
}

export function reasonValid(text: string): boolean {
  const n = reasonLength(text)
  return n >= REASON_MIN && n <= REASON_MAX
}

function decimalsOf(raw: string): number {
  const m = /^[+-]?\d*\.?(\d*)$/.exec(raw.trim().replace(',', '.'))
  return m ? m[1].length : 0
}

/** Nombre saisi (la virgule décimale française est acceptée), NaN si illisible. */
export function parseNumber(raw: string): number {
  const s = raw.trim().replace(',', '.')
  if (s === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN
  return Number(s)
}

export function validateField(field: RuleField, raw: string | undefined): RuleProblem | undefined {
  const value = (raw ?? '').trim()
  if (field.type === 'select') return field.options.includes(value) ? undefined : { code: 'required' }
  if (value === '') return { code: 'required' }
  const n = parseNumber(value)
  if (Number.isNaN(n)) return { code: 'number' }
  if (field.type === 'int' && !Number.isInteger(n)) return { code: 'integer' }
  if (field.type === 'decimal' && decimalsOf(value) > field.decimals) return { code: 'decimals', params: { decimals: field.decimals } }
  if (n < field.min || n > field.max) return { code: 'range', params: { min: field.min, max: field.max } }
  return undefined
}

export type CrossCheck = (values: Record<string, number>, problems: Record<string, RuleProblem>) => Record<string, RuleProblem>

/** Contrôle chaque champ puis, si les champs en jeu sont valides, les liens entre champs. */
export function validateRules(fields: RuleField[], draft: Draft, cross?: CrossCheck): Record<string, RuleProblem> {
  const out: Record<string, RuleProblem> = {}
  for (const f of fields) {
    const p = validateField(f, draft[f.key])
    if (p) out[f.key] = p
  }
  if (!cross) return out
  const numbers: Record<string, number> = {}
  for (const f of fields) if (f.type !== 'select' && !out[f.key]) numbers[f.key] = parseNumber(draft[f.key])
  return { ...out, ...cross(numbers, out) }
}

/** Colis : 0 = aucun rappel ; si les deux existent, le premier vient avant le second. */
export const parcelRulesCross: CrossCheck = (v, problems) => {
  const out: Record<string, RuleProblem> = {}
  const a = v.firstEarlyReminderDay
  const b = v.secondEarlyReminderDay
  if (a !== undefined && b !== undefined && a > 0 && b > 0 && a >= b && !problems.secondEarlyReminderDay) out.secondEarlyReminderDay = { code: 'order' }
  return out
}

/** Remise : le seuil d'alerte ne descend pas sous le nombre d'essais. */
export const handoverRulesCross: CrossCheck = (v, problems) => {
  const out: Record<string, RuleProblem> = {}
  if (v.maxAttempts !== undefined && v.alertThreshold !== undefined && v.alertThreshold < v.maxAttempts && !problems.alertThreshold) out.alertThreshold = { code: 'alert' }
  return out
}

export const PARCEL_RULE_FIELDS: RuleField[] = [
  { key: 'recipientChangeFee', type: 'decimal', min: 0, max: 1_000_000, decimals: 2 },
  { key: 'currency', type: 'select', options: ['XAF', 'XOF', 'EUR', 'USD'] },
  { key: 'firstEarlyReminderDay', type: 'int', min: 0, max: 59 },
  { key: 'secondEarlyReminderDay', type: 'int', min: 0, max: 59 },
]

export const DESTINATION_RULE_FIELDS: RuleField[] = [
  { key: 'referenceSpeedKmh', type: 'int', min: 5, max: 120 },
  { key: 'maxRoadFactor', type: 'decimal', min: 1, max: 5, decimals: 2 },
  { key: 'minimumFee', type: 'decimal', min: 0, max: 1_000_000, decimals: 2 },
  { key: 'consentMinutes', type: 'int', min: 5, max: 1440 },
]

export const HANDOVER_RULE_FIELDS: RuleField[] = [
  { key: 'maxAttempts', type: 'int', min: 3, max: 10 },
  { key: 'blockMinutes', type: 'int', min: 5, max: 1440 },
  { key: 'alertThreshold', type: 'int', min: 5, max: 100 },
]

/** Argent (D-361, D-373…) : bornes de MoneyRulesService. */
export const MONEY_RULE_FIELDS: RuleField[] = [
  { key: 'cashVarianceThreshold', type: 'decimal', min: 0, max: 100_000_000, decimals: 2 },
  { key: 'cashRemitDeadlineHours', type: 'int', min: 1, max: 720 },
  { key: 'agencySharePercent', type: 'decimal', min: 0, max: 100, decimals: 2 },
  { key: 'codMaxAmount', type: 'decimal', min: 0, max: 100_000_000, decimals: 2 },
  { key: 'cancellationFeePercent', type: 'decimal', min: 0, max: 100, decimals: 2 },
  { key: 'unpaidReminderDays', type: 'int', min: 1, max: 365 },
]

/** Livraison : preuve obligatoire, nombre de livreurs notifiés, plafond d'indemnité, seuil d'identité (DeliveryOpsRulesService). */
export const DELIVERY_OPS_RULE_FIELDS: RuleField[] = [
  { key: 'proofRequired', type: 'select', options: ['false', 'true'], boolean: true },
  { key: 'matchingMaxNotified', type: 'int', min: 1, max: 200 },
  { key: 'compensationCap', type: 'decimal', min: 0, max: 1_000_000_000, decimals: 2 },
  { key: 'declaredValueIdentityThreshold', type: 'decimal', min: 0, max: 1_000_000_000, decimals: 2 },
  { key: 'currency', type: 'select', options: ['XAF', 'XOF', 'EUR', 'USD'] },
]

/** Market : commission de la plateforme (0 à 50 %, en fraction) et expiration des demandes de devis (MarketRulesService). */
export const MARKET_RULE_FIELDS: RuleField[] = [
  { key: 'commissionRate', type: 'decimal', min: 0, max: 0.5, decimals: 4 },
  { key: 'quoteExpiryDays', type: 'int', min: 1, max: 90 },
]

/** Valeurs du Core → saisies du formulaire. */
export function toDraft(fields: RuleField[], data: Record<string, unknown> | undefined): Draft {
  return Object.fromEntries(fields.map((f) => [f.key, data?.[f.key] === null || data?.[f.key] === undefined ? '' : String(data[f.key])]))
}

/** Saisies → corps de la requête (nombres, jamais de texte pour une valeur numérique). */
export function toBody(fields: RuleField[], draft: Draft): Record<string, number | string | boolean> {
  return Object.fromEntries(fields.map((f) => [f.key, f.type === 'select' ? (f.boolean ? draft[f.key].trim() === 'true' : draft[f.key].trim()) : parseNumber(draft[f.key])]))
}

function same(field: RuleField, a: unknown, b: string): boolean {
  if (field.type === 'select') return String(a ?? '').trim() === b.trim()
  const x = Number(a)
  const y = parseNumber(b)
  return !Number.isNaN(x) && !Number.isNaN(y) && x === y
}

/** Les champs que l'administrateur a réellement modifiés (pour la confirmation et le bouton Enregistrer). */
export function changes(fields: RuleField[], current: Record<string, unknown> | undefined, draft: Draft): Array<{ key: string; before: string; after: string }> {
  if (!current) return []
  return fields.filter((f) => !same(f, current[f.key], draft[f.key] ?? '')).map((f) => ({ key: f.key, before: String(current[f.key] ?? '—'), after: (draft[f.key] ?? '').trim() }))
}

/** Les détails d'une ligne du journal (`before`/`after`) arrivent en objet ou en texte JSON. */
export function parseDetails(raw: unknown): Record<string, unknown> | undefined {
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      const v = JSON.parse(raw)
      return v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined
    } catch {
      return undefined
    }
  }
  return undefined
}

/** Ce qu'une ligne du journal a changé : champ par champ si `before`/`after` sont des objets, une seule valeur sinon. */
export function diffOf(details: Record<string, unknown> | undefined): Array<{ key: string; before: string; after: string }> {
  if (!details) return []
  const { before, after } = details
  // 500 et 500.00 sont la même valeur : un nombre se compare comme un nombre.
  const show = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : typeof v === 'number' ? String(v) : String(v))
  const equal = (x: unknown, y: unknown) => (typeof x === 'number' && typeof y === 'number' ? x === y : show(x) === show(y))
  if (before && after && typeof before === 'object' && typeof after === 'object') {
    const b = before as Record<string, unknown>
    const a = after as Record<string, unknown>
    return Object.keys({ ...b, ...a })
      .filter((k) => !equal(b[k], a[k]))
      .map((k) => ({ key: k, before: show(b[k]), after: show(a[k]) }))
  }
  if (before !== undefined || after !== undefined) return [{ key: '', before: show(before), after: show(after) }]
  return []
}
