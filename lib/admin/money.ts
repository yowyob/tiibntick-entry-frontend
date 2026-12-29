/**
 * Argent : saisies de l'administrateur contrôlées avant l'envoi. Le Core tranche toujours (un 400 est affiché tel quel).
 * Motif des décisions sur de l'argent : 10 caractères au moins (ADMIN_REASON_TOO_SHORT sinon) ; note d'un règlement payé à la main : idem.
 */
export const MONEY_REASON_MIN = 10

export type CashProblem = 'required' | 'number' | 'negative' | 'decimals'

/** Montant remis lors du comptage : positif ou nul, deux décimales au plus, virgule française acceptée. */
export function remittedAmountProblem(raw: string): CashProblem | undefined {
  const v = raw.trim().replace(/\s/g, '').replace(',', '.')
  if (v === '') return 'required'
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(v)) return 'number'
  if (Number(v) < 0) return 'negative'
  const decimals = /\.(\d*)$/.exec(v)?.[1].length ?? 0
  return decimals > 2 ? 'decimals' : undefined
}

export const parseRemitted = (raw: string): number => Number(raw.trim().replace(/\s/g, '').replace(',', '.'))

/** Ce que dit un contrôle Core ↔ Kernel : combien de séquestres et de caisses vérifiés, combien d'écarts (un cas d'argent chacun). */
export function reconciliationSummary(result: unknown): { escrowsChecked: number; cashChecked: number; gaps: number } {
  const r = (result && typeof result === 'object' ? result : {}) as Record<string, unknown>
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  return { escrowsChecked: n(r.escrowsChecked), cashChecked: n(r.cashChecked), gaps: n(r.gaps) }
}

/** Écart d'une clôture : attendu − remis ; positif = manque, négatif = excédent. */
export function varianceKind(variance: unknown): 'short' | 'surplus' | 'none' {
  const v = Number(variance)
  return !Number.isFinite(v) || v === 0 ? 'none' : v > 0 ? 'short' : 'surplus'
}

/** Mois d'un relevé : AAAA-MM (UTC), pas dans le futur. */
export function statementMonthProblem(raw: string, now: Date = new Date()): 'required' | 'format' | 'future' | undefined {
  const v = raw.trim()
  if (!v) return 'required'
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(v)
  if (!m) return 'format'
  const asked = Number(m[1]) * 12 + Number(m[2]) - 1
  return asked > now.getUTCFullYear() * 12 + now.getUTCMonth() ? 'future' : undefined
}

export const statementFileName = (partyId: string, month: string) => `releve-${partyId.slice(0, 8)}-${month}.csv`
