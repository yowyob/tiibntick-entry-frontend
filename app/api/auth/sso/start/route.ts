/**
 * Adresse d'entrée commune à toutes les applications Yowyob : c'est elle que visent les lanceurs des autres
 * applications (avec `organization_id` et `agency_id`). Ici, elle ouvre la console d'administration.
 */
export { GET } from '@/app/api/admin/auth/sso/start/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
