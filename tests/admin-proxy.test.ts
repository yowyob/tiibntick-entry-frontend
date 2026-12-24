import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { sameOrigin } from '@/lib/admin/server/proxy'

const req = (headers: Record<string, string>) => new NextRequest('http://localhost:3010/api/admin/core/api/v1/x', { method: 'POST', headers })

describe('relais admin : garde inter-sites', () => {
  it('accepte une requête sans Origin (serveur à serveur) ou de la même origine', () => {
    expect(sameOrigin(req({ host: 'admin.example.org' }))).toBe(true)
    expect(sameOrigin(req({ host: 'admin.example.org', origin: 'https://admin.example.org' }))).toBe(true)
  })
  it("suit l'hôte transmis par le proxy devant l'application", () => {
    expect(sameOrigin(req({ host: 'internal:3010', 'x-forwarded-host': 'admin.example.org', origin: 'https://admin.example.org' }))).toBe(true)
  })
  it('refuse une autre origine et une origine illisible', () => {
    expect(sameOrigin(req({ host: 'admin.example.org', origin: 'https://evil.example.com' }))).toBe(false)
    expect(sameOrigin(req({ host: 'admin.example.org', origin: 'pas une adresse' }))).toBe(false)
  })
})
