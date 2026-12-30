/** Validations of the compliance screen, the same bounds as the Core (indicators and exports). */

export type PeriodProblem = 'required' | 'order' | 'tooLong'

const DAY = 86_400_000

/** The Core refuses an empty period, a period that ends before it starts and one longer than 366 days. */
export function periodProblem(from: string, to: string): PeriodProblem | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return 'required'
  const a = Date.parse(`${from}T00:00:00Z`)
  const b = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return 'required'
  if (b < a) return 'order'
  if ((b - a) / DAY > 366) return 'tooLong'
  return null
}

export const EXPORT_KINDS = ['invoices', 'credit-notes', 'settlements'] as const
export type ExportKind = (typeof EXPORT_KINDS)[number]

export function exportFileName(kind: ExportKind, from: string, to: string): string {
  return `${kind}-${from}-${to}.csv`
}

/** A decision of a request of a person needs a reason of at least 10 characters (refusals included). */
export const DATA_REQUEST_REASON_MIN = 10

export function dataRequestState(r: { status?: string; overdue?: boolean }): 'overdue' | 'pending' | 'done' {
  if (String(r.status).toUpperCase() !== 'PENDING') return 'done'
  return r.overdue ? 'overdue' : 'pending'
}
