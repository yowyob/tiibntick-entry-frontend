import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

/* ---- faux Core : mêmes réponses que EscrowAdminService (GET et POST /api/v1/admin/payments/platform-wallet) ---- */

type Call = { method: string; url: string; body: string }
let server: Server
let base = ''
let calls: Call[] = []
let failNext: number | null = null
const ME = '5d0b3f0e-1111-4c2a-9a55-0a7a3b6c9d10'
const state: { source: 'NONE' | 'CHOSEN' | 'CONFIGURED'; walletId?: string } = { source: 'NONE' }

function reply(res: import('node:http').ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}
const view = () =>
  state.source === 'NONE'
    ? { configured: false, source: 'NONE', hint: 'No platform wallet' }
    : { configured: true, source: state.source, walletId: state.walletId, valid: true, found: true, balance: 0, ownerType: 'USER' }

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      calls.push({ method: req.method ?? '', url: req.url ?? '', body: raw })
      if (failNext) {
        const status = failNext
        failNext = null
        return reply(res, status, { message: 'indisponible' })
      }
      if (req.url !== '/api/admin/core/api/v1/admin/payments/platform-wallet') return reply(res, 404, { message: 'inconnu' })
      if (req.method === 'GET') return reply(res, 200, view())
      if (state.source === 'CONFIGURED') {
        return reply(res, 409, { errorCode: 'PLATFORM_WALLET_CONFIGURED', message: 'The platform wallet is set by TNT_PAYMENTS_PLATFORM_WALLET_ID: remove it to choose another' })
      }
      state.source = 'CHOSEN'
      state.walletId = ME
      return reply(res, 200, view())
    })
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const realFetch = globalThis.fetch
  ;(globalThis as any).window = { location: { origin: base, assign: () => {} } }
  globalThis.fetch = ((input: any, init?: any) => realFetch(typeof input === 'string' && input.startsWith('/') ? base + input : input, init)) as typeof fetch
})
afterAll(() => new Promise<void>((ok) => server.close(() => ok())))

describe('faux Core : définir le portefeuille de la plateforme depuis la console', () => {
  it('POST sans corps sur la route du Core (le Core prend le compte connecté), puis la lecture montre le choix', async () => {
    const { get, post, unwrap } = await import('@/lib/admin/client/api')
    calls = []
    expect(unwrap<Record<string, unknown>>(await get('/api/v1/admin/payments/platform-wallet')).source).toBe('NONE')
    await post('/api/v1/admin/payments/platform-wallet')
    const sent = calls.find((c) => c.method === 'POST')!
    expect(sent.url).toBe('/api/admin/core/api/v1/admin/payments/platform-wallet')
    expect(sent.body).toBe('')
    const after = unwrap<Record<string, unknown>>(await get('/api/v1/admin/payments/platform-wallet'))
    expect(after).toMatchObject({ configured: true, source: 'CHOSEN', walletId: ME })
  })

  it('remplacer un portefeuille déjà choisi : même appel, le Core répond 200', async () => {
    const { post } = await import('@/lib/admin/client/api')
    calls = []
    await post('/api/v1/admin/payments/platform-wallet')
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
    expect(state.source).toBe('CHOSEN')
  })

  it('identifiant réglé dans l’environnement : refus 409, message du Core donné tel quel, rien n’est changé', async () => {
    const { post, ApiError, errorText } = await import('@/lib/admin/client/api')
    state.source = 'CONFIGURED'
    state.walletId = 'aaaaaaaa-0000-4000-8000-000000000001'
    const err = await post('/api/v1/admin/payments/platform-wallet').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(409)
    expect(err.code).toBe('PLATFORM_WALLET_CONFIGURED')
    expect(errorText(err)).toContain('TNT_PAYMENTS_PLATFORM_WALLET_ID')
    expect(state).toEqual({ source: 'CONFIGURED', walletId: 'aaaaaaaa-0000-4000-8000-000000000001' })
  })

  it('une écriture n’est JAMAIS rejouée toute seule (503) : un seul POST part', async () => {
    const { post } = await import('@/lib/admin/client/api')
    state.source = 'NONE'
    calls = []
    failNext = 503
    await expect(post('/api/v1/admin/payments/platform-wallet')).rejects.toMatchObject({ status: 503 })
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
    expect(state.source).toBe('NONE')
  })
})
