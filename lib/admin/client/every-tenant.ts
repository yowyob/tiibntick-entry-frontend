/** Les vues « tous tenants » du Core, avec repli sur la liste de l'espace courant tant qu'il ne les sert pas. */
import { ApiError, get, getPage, unwrapList, type ListPage } from './api'

type Row = Record<string, any>
type Query = Record<string, string | number>

/** Les listes tous tenants sont en colonnes brutes (`filed_at`) : on ajoute les noms des réponses habituelles. */
const camel = (row: Row): Row => ({ ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v])), ...row })

/** La liste de tous les tenants quand le Core la sert ; sinon (404) `otherwise`. */
export async function everyTenant(path: string, query: Query, otherwise: () => Promise<Row[]>): Promise<ListPage<Row>> {
  try {
    const { items, total } = await getPage<Row>(path, query)
    return { items: items.map(camel), total }
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 404) throw err
    return { items: await otherwise(), total: null }
  }
}

const PAGE = 100
/** Au-delà, une liste à choix n'est plus praticable : la recherche par identifiant reste disponible. */
const MAX_PAGES = 5

/** Les agences de tous les espaces (chacune porte son `tenantId`), pour les écrans qui les choisissent. */
export async function allAgencies(tenant: string): Promise<Row[]> {
  const own = async () => unwrapList<Row>(await get(`/api/v1/tenants/${tenant}/agency-registry/agencies`))
  const rows: Row[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    let fallback = false
    const { items: batch } = await everyTenant('/api/v1/admin/agencies', { page, size: PAGE }, async () => ((fallback = true), own()))
    rows.push(...batch)
    if (fallback || batch.length < PAGE) break
  }
  return rows
}
