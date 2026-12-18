'use client'

import { useEffect, useState } from 'react'
import { get, unwrapList } from '@/lib/admin/client/api'
import { Id } from '../ui/Misc'

/** Un même compte revient à chaque message : on ne le demande qu'une fois. */
const cache = new Map<string, Promise<string | null>>()

function nameOf(id: string): Promise<string | null> {
  let found = cache.get(id)
  if (!found) {
    found = get('/api/v1/admin/users', { q: id, page: 0, size: 1 })
      .then((r) => {
        const row = unwrapList<Record<string, any>>(r).find((x) => String(x.id) === id)
        return row ? String(row.name || row.email || '') || null : null
      })
      .catch(() => {
        cache.delete(id)
        return null
      })
    cache.set(id, found)
  }
  return found
}

/** Le nom d'un compte quand le Core le connaît, son identifiant sinon. */
export default function UserName({ id }: { id: unknown }) {
  const [name, setName] = useState<string | null>(null)
  const key = id ? String(id) : ''
  useEffect(() => {
    let live = true
    setName(null)
    if (key) void nameOf(key).then((n) => live && setName(n))
    return () => {
      live = false
    }
  }, [key])
  return name ? <span>{name}</span> : <Id value={id} />
}
