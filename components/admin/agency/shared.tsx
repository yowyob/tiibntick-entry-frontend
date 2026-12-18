import type { ActionDef } from '../cases/types'

export type Row = Record<string, any>
/** Traducteur d'un espace de noms (next-intl), sans dépendre de ses types générés. */
export type T = (key: string, values?: Record<string, any>) => string

/** Racine des routes d'Agency pour un espace (tenant). */
export const reg = (tenant: string) => `/api/v1/tenants/${tenant}/agency-registry`
export const byAge = (key: string) => (a: Row, b: Row) => new Date(a[key] ?? 0).getTime() - new Date(b[key] ?? 0).getTime()
export const is = (r: Row, ...s: string[]) => s.includes(String(r.status).toUpperCase())
export const num = (v: string | undefined) => (v && v.trim() !== '' ? Number(v) : undefined)

/**
 * Une décision d'administration : les textes viennent de `actions.<id>.{label,title,text,done}` de l'espace de noms.
 * La confirmation reprend le libellé de l'action ; le motif est demandé seulement si `reason` le dit.
 */
export function act(t: T, id: string, run: ActionDef<Row>['run'], o: Partial<ActionDef<Row>> = {}): ActionDef<Row> {
  return {
    id,
    label: t(`actions.${id}.label`),
    title: t(`actions.${id}.title`),
    text: t(`actions.${id}.text`),
    confirmLabel: t(`actions.${id}.label`),
    success: t(`actions.${id}.done`),
    reason: 'none',
    run,
    ...o,
  }
}
