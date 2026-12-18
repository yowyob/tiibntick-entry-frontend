'use client'

import { useQuery } from './use-query'

export type AdminUser = { id: string; name: string; email: string; tenantId?: string }

/** L'administrateur connecté (identifiant et espace). Les jetons ne sont jamais exposés au navigateur. */
export function useAdminSession(): AdminUser | undefined {
  const q = useQuery(async () => {
    const res = await fetch('/api/admin/auth/session', { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    return ((await res.json()) as { user: AdminUser }).user
  }, [])
  return q.data
}
