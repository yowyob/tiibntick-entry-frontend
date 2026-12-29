import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { NextRequest } from 'next/server'

/** Cookies de la « requête en cours » : remplacés par une simple Map, car `next/headers` n'existe que dans une vraie requête. */
const jar = vi.hoisted(() => new Map<string, string>())
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined), has: (name: string) => jar.has(name) }),
}))

import { accountRefusalFromFields, isAccountCode, readRefusalBody, refusalFields } from '@/lib/admin/refusal'
import { accountFromRefusal, canWrite, isSanctioned, toMyAccount } from '@/lib/admin/client/account'

/** Faux Core : enregistre ce qu'il reçoit et répond selon « METHODE chemin » (corps vide, page HTML, retard possibles). */
type Answer = { status: number; body?: unknown; html?: boolean; delayMs?: number }
let server: http.Server
let seen: { method: string; url: string; auth?: string; body: string }[] = []
let answers: Record<string, Answer> = {}

const KEY = 'k'.repeat(40)
beforeAll(async () => {
  server = http.createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      const key = `${req.method} ${(req.url ?? '').split('?')[0]}`
      seen.push({ method: req.method ?? '', url: req.url ?? '', auth: req.headers.authorization, body })
      const a = answers[key] ?? { status: 404, body: { message: `inconnu ${key}` } }
      setTimeout(() => {
        if (a.html) { res.writeHead(a.status, { 'content-type': 'text/html' }); res.end('<html>502 Bad Gateway</html>'); return }
        res.writeHead(a.status, { 'content-type': 'application/json' })
        res.end(a.body === undefined ? '' : JSON.stringify(a.body))
      }, a.delayMs ?? 0)
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  process.env.TNT_CORE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  process.env.TNT_ADMIN_CLIENT_ID = 'admin-client'
  process.env.TNT_ADMIN_API_KEY = 'admin-key'
  process.env.ADMIN_SESSION_SECRET = KEY
  process.env.ADMIN_COOKIE_SECURE = 'false'
})
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())))
beforeEach(() => { seen = []; answers = {}; jar.clear() })
afterEach(() => vi.unstubAllGlobals())

const ADMINS = 'GET /api/v1/admin/platform-admins'
const SUPPORT = 'POST /api/v1/users/me/support-message'
const banned = { status: 403, error: 'Forbidden', code: 'ACCOUNT_BANNED', reason: 'Fraude avérée', until: null, support: '/api/v1/users/me/support-message' }
const suspended = { status: 403, error: 'Forbidden', code: 'ACCOUNT_SUSPENDED', reason: 'Retards répétés', until: '2027-01-05T10:00:00Z' }

/** Un jeton d'accès factice dont on connaît l'expiration (le serveur ne vérifie pas la signature). */
const jwt = (exp = Math.floor(Date.now() / 1000) + 900) => `h.${Buffer.from(JSON.stringify({ sub: 'u1', tid: 't1', exp })).toString('base64url')}.s`

describe('refus du Core : lecture', () => {
  it('reconnaît banni, suspendu, restreint, avec motif et fin', () => {
    expect(readRefusalBody(403, banned)).toEqual({ kind: 'ACCOUNT', code: 'ACCOUNT_BANNED', status: 'BANNED', reason: 'Fraude avérée', until: null })
    expect(readRefusalBody(403, suspended)).toMatchObject({ status: 'SUSPENDED', until: '2027-01-05T10:00:00Z' })
    expect(readRefusalBody(403, { code: 'ACCOUNT_RESTRICTED', reason: '' })).toMatchObject({ status: 'RESTRICTED', reason: undefined })
  })
  it('identité exigée, code à la racine ou dans les propriétés du problème', () => {
    expect(readRefusalBody(403, { code: 'IDENTITY_REQUIRED', scope: 'DELIVERY' })).toEqual({ kind: 'IDENTITY', code: 'IDENTITY_REQUIRED', scope: 'DELIVERY' })
    expect(readRefusalBody(403, { properties: { code: 'IDENTITY_REQUIRED', scope: 'WITHDRAWAL' } })).toMatchObject({ scope: 'WITHDRAWAL' })
  })
  it('tout autre refus ou réponse est ignoré', () => {
    expect(readRefusalBody(403, { message: 'Access denied' })).toBeNull()
    expect(readRefusalBody(401, banned)).toBeNull()
    expect(readRefusalBody(403, null)).toBeNull()
    expect(readRefusalBody(403, 'texte')).toBeNull()
    expect(isAccountCode('ACCOUNT_BANNED')).toBe(true)
    expect(isAccountCode('NOT_PLATFORM_ADMIN')).toBe(false)
  })
  it('passe du refus aux champs de réponse du serveur et revient', () => {
    const r = readRefusalBody(403, suspended)!
    expect(r.kind === 'ACCOUNT' && accountRefusalFromFields(refusalFields(r))).toEqual(r)
    expect(accountRefusalFromFields({ code: 'AUTRE' })).toBeNull()
  })
  it('un statut : lecture de « mon compte », valeurs inconnues ramenées à actif, écritures seulement si actif', () => {
    expect(toMyAccount({ data: { status: 'SUSPENDED', statusReason: 'x', statusUntil: '2027-01-05T10:00:00Z' } })).toMatchObject({ status: 'SUSPENDED', statusReason: 'x' })
    expect(toMyAccount({ status: 'WEIRD' })).toMatchObject({ status: 'ACTIVE' })
    expect(toMyAccount(null)).toMatchObject({ status: 'ACTIVE' })
    expect(canWrite(null)).toBe(true)
    for (const status of ['RESTRICTED', 'SUSPENDED', 'BANNED'] as const) { expect(isSanctioned({ status })).toBe(true); expect(canWrite({ status })).toBe(false) }
    expect(accountFromRefusal(readRefusalBody(403, banned) as never)).toMatchObject({ status: 'BANNED', fromRefusal: true })
  })
})

describe('contrôle d’accès à la console (verifyPlatformAdmin)', () => {
  it('administrateur : 200 ; autre compte : 403 sans code ; identité exigée : pas une sanction', async () => {
    const { verifyPlatformAdmin } = await import('@/lib/admin/server/gateway')
    answers[ADMINS] = { status: 200, body: [] }
    expect(await verifyPlatformAdmin('tok')).toBe('admin')
    expect(seen[0].auth).toBe('Bearer tok')
    answers[ADMINS] = { status: 403, body: { message: 'Access denied' } }
    expect(await verifyPlatformAdmin('tok')).toBe('forbidden')
    answers[ADMINS] = { status: 403 }
    expect(await verifyPlatformAdmin('tok')).toBe('forbidden')
    answers[ADMINS] = { status: 403, body: { code: 'IDENTITY_REQUIRED', scope: 'DELIVERY' } }
    expect(await verifyPlatformAdmin('tok')).toBe('forbidden')
    answers[ADMINS] = { status: 401, body: {} }
    expect(await verifyPlatformAdmin('tok')).toBe('forbidden')
  })

  it('compte banni ou suspendu : le refus est rendu avec motif et fin (ce n’est pas « pas administrateur »)', async () => {
    const { verifyPlatformAdmin } = await import('@/lib/admin/server/gateway')
    answers[ADMINS] = { status: 403, body: banned }
    expect(await verifyPlatformAdmin('tok')).toEqual({ refused: expect.objectContaining({ code: 'ACCOUNT_BANNED', status: 'BANNED', reason: 'Fraude avérée' }) })
    answers[ADMINS] = { status: 403, body: suspended }
    expect(await verifyPlatformAdmin('tok')).toEqual({ refused: expect.objectContaining({ status: 'SUSPENDED', until: '2027-01-05T10:00:00Z' }) })
  })

  it('Core lent : le verdict arrive ; Core cassé (HTML), 5xx ou injoignable : indisponible', async () => {
    const { verifyPlatformAdmin } = await import('@/lib/admin/server/gateway')
    answers[ADMINS] = { status: 200, body: [], delayMs: 300 }
    expect(await verifyPlatformAdmin('tok')).toBe('admin')
    answers[ADMINS] = { status: 502, html: true }
    expect(await verifyPlatformAdmin('tok')).toBe('unavailable')
    answers[ADMINS] = { status: 500, body: {} }
    expect(await verifyPlatformAdmin('tok')).toBe('unavailable')
    const keep = process.env.TNT_CORE_URL
    process.env.TNT_CORE_URL = 'http://127.0.0.1:1'
    expect(await verifyPlatformAdmin('tok')).toBe('unavailable')
    process.env.TNT_CORE_URL = keep
  })
})

describe('connexion d’un compte sanctionné (finishLogin)', () => {
  const login = (accessToken: string) => ({ accessToken, refreshToken: 'refresh-secret', id: 'u1', email: 'admin@example.org' })
  const cookieOf = (res: Response, name: string) => res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))

  it('banni : 403 avec code, motif et fin ; aucune session, un laissez-passer support sans jeton de rafraîchissement', async () => {
    answers[ADMINS] = { status: 403, body: banned }
    const { finishLogin } = await import('@/lib/admin/server/login-flow')
    const token = jwt()
    const res = await finishLogin(login(token))
    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body).toMatchObject({ code: 'ACCOUNT_BANNED', reason: 'Fraude avérée', until: null })
    expect(JSON.stringify(body)).not.toContain(token)
    expect(cookieOf(res, 'tnt_adm.0')).toBeUndefined()
    const pass = cookieOf(res, 'tnt_adm_support.0')!
    expect(pass).toMatch(/HttpOnly/i)
    expect(pass).toMatch(/Path=\/api\/admin/i)
    expect(pass).not.toContain('refresh-secret')
    expect(pass).not.toContain(token.split('.')[1])
  })

  it('administrateur actif : session ouverte, laissez-passer effacé ; compte quelconque : toujours « pas administrateur »', async () => {
    const { finishLogin } = await import('@/lib/admin/server/login-flow')
    answers[ADMINS] = { status: 200, body: [] }
    answers['POST /api/v1/auth/logout'] = { status: 200, body: {} }
    const ok = await finishLogin(login(jwt()))
    expect(ok.status).toBe(200)
    expect(await ok.json()).toMatchObject({ step: 'done' })
    expect(cookieOf(ok, 'tnt_adm.0')).toBeDefined()
    expect(cookieOf(ok, 'tnt_adm_support.0')).toMatch(/Max-Age=0/i)
    answers[ADMINS] = { status: 403, body: { message: 'Access denied' } }
    const other = await finishLogin(login(jwt()))
    expect(other.status).toBe(403)
    expect((await other.json()).code).toBe('NOT_PLATFORM_ADMIN')
    expect(cookieOf(other, 'tnt_adm_support.0')).toMatch(/Max-Age=0/i) // le laissez-passer d'une autre personne ne survit pas
  })
})

describe('message au support', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    new NextRequest('http://localhost:3010/api/admin/account/support-message', { method: 'POST', headers: { host: 'localhost:3010', 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })

  /** Pose, dans le « navigateur », les cookies d'une réponse de connexion (session ou laissez-passer). */
  const carry = (res: Response) => {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';')
      const [name, ...v] = pair.split('=')
      if (/Max-Age=0/i.test(c) || v.join('=') === '') jar.delete(name)
      else jar.set(name, v.join('='))
    }
  }

  async function bannedPass() {
    answers[ADMINS] = { status: 403, body: banned }
    const { finishLogin } = await import('@/lib/admin/server/login-flow')
    carry(await finishLogin({ accessToken: jwt(), refreshToken: 'r', id: 'u1', email: 'a@b.c' }))
  }

  it('un compte banni écrit au support avec son laissez-passer, et rien d’autre n’est appelé', async () => {
    await bannedPass()
    seen = []
    answers[SUPPORT] = { status: 202 }
    const { POST } = await import('@/app/api/admin/account/support-message/route')
    const res = await POST(post({ body: '  Je conteste cette décision.  ' }))
    expect(res.status).toBe(202)
    expect(seen.map((s) => `${s.method} ${s.url}`)).toEqual(['POST /api/v1/users/me/support-message'])
    expect(JSON.parse(seen[0].body)).toEqual({ body: 'Je conteste cette décision.' })
    expect(seen[0].auth).toMatch(/^Bearer h\./)
  })

  it('la route du motif rend code, motif et fin, jamais le jeton ; sans laissez-passer : 404', async () => {
    const { GET } = await import('@/app/api/admin/auth/refusal/route')
    expect((await GET()).status).toBe(404)
    await bannedPass()
    const res = await GET()
    const text = await res.text()
    expect(JSON.parse(text)).toMatchObject({ code: 'ACCOUNT_BANNED', reason: 'Fraude avérée', until: null })
    expect(text).not.toMatch(/accessToken|Bearer|h\./)
  })

  it('sans session ni laissez-passer : 401 ; message vide ou trop long ; autre site : refusés sans appeler le Core', async () => {
    const { POST } = await import('@/app/api/admin/account/support-message/route')
    expect((await POST(post({ body: 'Bonjour' }))).status).toBe(401)
    await bannedPass()
    seen = []
    expect((await POST(post({ body: '   ' }))).status).toBe(400)
    expect((await POST(post('pas du json'))).status).toBe(400)
    expect((await POST(post({ body: 'x'.repeat(2001) }))).status).toBe(413)
    expect((await POST(post({ body: 'Bonjour' }, { origin: 'https://evil.example' }))).status).toBe(403)
    expect(seen).toHaveLength(0)
  })

  it('plus de cinq messages dans l’heure : 409 ; Core cassé ou injoignable : 502 ; jeton refusé : 401', async () => {
    await bannedPass()
    const { POST } = await import('@/app/api/admin/account/support-message/route')
    answers[SUPPORT] = { status: 409, body: {} }
    expect((await POST(post({ body: 'Bonjour' }))).status).toBe(409)
    answers[SUPPORT] = { status: 502, html: true }
    expect((await POST(post({ body: 'Bonjour' }))).status).toBe(502)
    answers[SUPPORT] = { status: 401, body: {} }
    expect((await POST(post({ body: 'Bonjour' }))).status).toBe(401)
    const keep = process.env.TNT_CORE_URL
    process.env.TNT_CORE_URL = 'http://127.0.0.1:1'
    expect((await POST(post({ body: 'Bonjour' }))).status).toBe(502)
    process.env.TNT_CORE_URL = keep
  })
})

describe('client d’API de la console : les refus de compte', () => {
  const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  let heard: unknown[]
  const fetchMock = vi.fn()
  beforeEach(() => {
    heard = []
    fetchMock.mockReset()
    const win = Object.assign(new EventTarget(), { location: { origin: 'http://localhost:3010', assign: vi.fn() } })
    vi.stubGlobal('window', win)
    vi.stubGlobal('fetch', fetchMock)
    win.addEventListener('tnt:account-refusal', (e) => heard.push((e as CustomEvent).detail))
  })

  it('un compte restreint refusé en écriture : l’erreur porte le refus, le bandeau est prévenu', async () => {
    fetchMock.mockResolvedValue(reply(403, { code: 'ACCOUNT_RESTRICTED', reason: 'Litige en cours', until: null }))
    const { post, ApiError } = await import('@/lib/admin/client/api')
    const err = await post('api/v1/x', {}).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(403)
    expect(err.refusal).toMatchObject({ kind: 'ACCOUNT', status: 'RESTRICTED', reason: 'Litige en cours' })
    expect(err.message).toBe('Litige en cours')
    expect(heard).toEqual([expect.objectContaining({ status: 'RESTRICTED' })])
  })

  it('la phrase courte suit la langue de la page quand l’enveloppe a posé son traducteur', async () => {
    fetchMock.mockResolvedValue(reply(403, { code: 'ACCOUNT_SUSPENDED', reason: 'Retards' }))
    const { setRefusalTranslator } = await import('@/lib/admin/client/account')
    const { get } = await import('@/lib/admin/client/api')
    setRefusalTranslator((r) => (r.kind === 'ACCOUNT' ? `compte ${r.status}` : 'identité'))
    expect((await get('api/v1/x').catch((e) => e)).message).toBe('compte SUSPENDED')
    setRefusalTranslator(null)
  })

  it('un autre 403, un 500 ou un succès ne déclenchent aucun bandeau', async () => {
    const { get } = await import('@/lib/admin/client/api')
    fetchMock.mockResolvedValue(reply(403, { message: 'Droit manquant' }))
    const denied = await get('api/v1/x').catch((e) => e)
    expect(denied.refusal).toBeUndefined()
    expect(denied.message).toBe('Droit manquant')
    fetchMock.mockResolvedValue(reply(500, { message: 'Oups' }))
    await get('api/v1/x', undefined, new AbortController().signal).catch(() => undefined)
    fetchMock.mockResolvedValue(reply(200, { data: { status: 'ACTIVE' } }))
    await get('api/v1/users/me')
    expect(heard).toEqual([])
  })
})

describe('laissez-passer « support » : portée, durée, clé, nettoyage', () => {
  const cookieOf = (res: Response, name: string) => res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))
  const carry = (res: Response) => {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';')
      const [name, ...v] = pair.split('=')
      if (/Max-Age=0/i.test(c) || v.join('=') === '') jar.delete(name)
      else jar.set(name, v.join('='))
    }
  }
  const sign = async (accessToken: string) => {
    answers[ADMINS] = { status: 403, body: banned }
    const { finishLogin } = await import('@/lib/admin/server/login-flow')
    return finishLogin({ accessToken, refreshToken: 'r', id: 'u1', email: 'a@b.c' })
  }
  const maxAge = (c: string) => Number(/Max-Age=(\d+)/i.exec(c)?.[1])

  it('cookie : httpOnly, SameSite=Lax, limité à /api/admin, au plus 15 minutes même avec un jeton qui dure une heure', async () => {
    const res = await sign(jwt(Math.floor(Date.now() / 1000) + 3600))
    const c = cookieOf(res, 'tnt_adm_support.0')!
    expect(c).toMatch(/HttpOnly/i)
    expect(c).toMatch(/SameSite=lax/i)
    expect(c).toMatch(/Path=\/api\/admin(;|$)/i)
    expect(maxAge(c)).toBeLessThanOrEqual(900)
    expect(maxAge(c)).toBeGreaterThan(800)
    expect(c).not.toMatch(/Secure/i) // ADMIN_COOKIE_SECURE=false dans ces tests
  })

  it('jeton qui expire dans 2 minutes : le laissez-passer ne lui survit pas ; jeton déjà expiré : durée plancher d’une minute', async () => {
    expect(maxAge(cookieOf(await sign(jwt(Math.floor(Date.now() / 1000) + 120)), 'tnt_adm_support.0')!)).toBeLessThanOrEqual(120)
    expect(maxAge(cookieOf(await sign(jwt(Math.floor(Date.now() / 1000) - 50)), 'tnt_adm_support.0')!)).toBe(60)
  })

  it('en production le cookie est « Secure » par défaut (variable absente)', async () => {
    const keep = process.env.ADMIN_COOKIE_SECURE
    delete process.env.ADMIN_COOKIE_SECURE
    const env = process.env as Record<string, string | undefined>
    const node = env.NODE_ENV
    env.NODE_ENV = 'production'
    try {
      expect(cookieOf(await sign(jwt()), 'tnt_adm_support.0')).toMatch(/Secure/i)
    } finally {
      env.NODE_ENV = node
      process.env.ADMIN_COOKIE_SECURE = keep
    }
  })

  it('contenu chiffré : ni jeton ni motif en clair ; falsifié ou chiffré avec une autre clé : ignoré', async () => {
    const res = await sign(jwt())
    carry(res)
    const raw = [...jar.values()].join('')
    expect(raw).not.toContain('Fraude')
    const { readSupportPass } = await import('@/lib/admin/server/session')
    expect((await readSupportPass())?.refusal.code).toBe('ACCOUNT_BANNED')
    jar.set('tnt_adm_support.0', jar.get('tnt_adm_support.0')!.slice(0, -4) + 'AAAA')
    expect(await readSupportPass()).toBeNull()
    jar.clear()
    carry(res)
    const keep = process.env.ADMIN_SESSION_SECRET
    process.env.ADMIN_SESSION_SECRET = 'autre-cle-'.repeat(5)
    expect(await readSupportPass()).toBeNull()
    process.env.ADMIN_SESSION_SECRET = keep
  })

  it('laissez-passer périmé (champ interne) : refusé même si le cookie est encore envoyé', async () => {
    carry(await sign(jwt()))
    const { readSupportPass } = await import('@/lib/admin/server/session')
    expect(await readSupportPass()).not.toBeNull()
    const realNow = Date.now
    Date.now = () => realNow() + 16 * 60_000
    try {
      expect(await readSupportPass()).toBeNull()
    } finally {
      Date.now = realNow
    }
  })

  it('clé de session absente : le laissez-passer est illisible, donc inexistant (échec fermé) : aucun appel au Core', async () => {
    carry(await sign(jwt()))
    const keep = process.env.ADMIN_SESSION_SECRET
    process.env.ADMIN_SESSION_SECRET = ''
    try {
      const { GET } = await import('@/app/api/admin/auth/refusal/route')
      expect((await GET()).status).toBe(404)
      const { POST } = await import('@/app/api/admin/account/support-message/route')
      const res = await POST(new NextRequest('http://localhost:3010/api/admin/account/support-message', { method: 'POST', headers: { host: 'localhost:3010', 'content-type': 'application/json' }, body: JSON.stringify({ body: 'Bonjour' }) }))
      expect(res.status).toBe(401)
      expect(seen.filter((s) => s.url.includes('support-message'))).toHaveLength(0)
    } finally {
      process.env.ADMIN_SESSION_SECRET = keep
    }
  })

  it('le laissez-passer d’une autre personne est effacé par la connexion suivante (compte non administrateur) et par la déconnexion', async () => {
    const { finishLogin } = await import('@/lib/admin/server/login-flow')
    answers['POST /api/v1/auth/logout'] = { status: 200, body: {} }
    answers[ADMINS] = { status: 403, body: { message: 'Access denied' } }
    const other = await finishLogin({ accessToken: jwt(), refreshToken: 'r', id: 'u2', email: 'x@y.z' })
    expect(cookieOf(other, 'tnt_adm_support.0')).toMatch(/Max-Age=0/i)
    const { POST } = await import('@/app/api/admin/auth/logout/route')
    const out = await POST(new NextRequest('http://localhost:3010/api/admin/auth/logout', { method: 'POST', headers: { host: 'localhost:3010', 'content-type': 'application/json' }, body: '{}' }))
    expect(cookieOf(out, 'tnt_adm_support.0')).toMatch(/Max-Age=0/i)
  })

  it('le message est envoyé avec le jeton de la session de la console quand il y en a une, jamais celui du laissez-passer', async () => {
    carry(await sign(jwt()))
    const { writeSession } = await import('@/lib/admin/server/session')
    const { NextResponse } = await import('next/server')
    const holder = NextResponse.json({})
    writeSession(holder, { accessToken: 'h.' + Buffer.from(JSON.stringify({ sub: 'admin', exp: Math.floor(Date.now() / 1000) + 900 })).toString('base64url') + '.s', accessExp: Date.now() + 900_000, user: { id: 'a', name: 'A', email: 'a@b.c' } })
    carry(holder)
    answers[SUPPORT] = { status: 202 }
    seen = []
    const { POST } = await import('@/app/api/admin/account/support-message/route')
    await POST(new NextRequest('http://localhost:3010/api/admin/account/support-message', { method: 'POST', headers: { host: 'localhost:3010', 'content-type': 'application/json' }, body: JSON.stringify({ body: 'Bonjour' }) }))
    expect(Buffer.from(seen[0].auth!.split('.')[1], 'base64url').toString()).toContain('"sub":"admin"')
  })
})
