import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'
import { NAV } from '@/lib/admin/nav'
import {
  DESTINATION_RULE_FIELDS, HANDOVER_RULE_FIELDS, PARCEL_RULE_FIELDS, changes, diffOf, handoverRulesCross, parcelRulesCross,
  parseDetails, reasonValid, toBody, toDraft, validateRules,
} from '@/lib/admin/rules'

const parcel = (o: Record<string, string> = {}) => ({ recipientChangeFee: '500', currency: 'XAF', firstEarlyReminderDay: '1', secondEarlyReminderDay: '4', ...o })
const place = (o: Record<string, string> = {}) => ({ referenceSpeedKmh: '30', maxRoadFactor: '2', minimumFee: '200', consentMinutes: '30', ...o })
const handover = (o: Record<string, string> = {}) => ({ maxAttempts: '5', blockMinutes: '15', alertThreshold: '10', ...o })
const codes = (fields: typeof PARCEL_RULE_FIELDS, draft: Record<string, string>, cross?: Parameters<typeof validateRules>[2]) =>
  Object.fromEntries(Object.entries(validateRules(fields, draft, cross)).map(([k, v]) => [k, v.code]))

describe('règles colis : les bornes du Core, montrées avant l’envoi', () => {
  it('les valeurs par défaut du Core sont acceptées', () => {
    expect(codes(PARCEL_RULE_FIELDS, parcel(), parcelRulesCross)).toEqual({})
    expect(codes(DESTINATION_RULE_FIELDS, place())).toEqual({})
    expect(codes(HANDOVER_RULE_FIELDS, handover(), handoverRulesCross)).toEqual({})
  })

  it('frais : de 0 à 1 000 000, deux décimales au plus, virgule française acceptée', () => {
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '-1' }))).toEqual({ recipientChangeFee: 'range' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '1000001' }))).toEqual({ recipientChangeFee: 'range' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '0' }))).toEqual({})
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '1000000' }))).toEqual({})
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '12,5' }))).toEqual({})
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '1.234' }))).toEqual({ recipientChangeFee: 'decimals' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: 'abc' }))).toEqual({ recipientChangeFee: 'number' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '' }))).toEqual({ recipientChangeFee: 'required' })
  })

  it('rappels : 0 = aucun, de 0 à 59, entiers, le premier avant le second', () => {
    expect(codes(PARCEL_RULE_FIELDS, parcel({ firstEarlyReminderDay: '0', secondEarlyReminderDay: '0' }), parcelRulesCross)).toEqual({})
    expect(codes(PARCEL_RULE_FIELDS, parcel({ firstEarlyReminderDay: '0', secondEarlyReminderDay: '4' }), parcelRulesCross)).toEqual({})
    expect(codes(PARCEL_RULE_FIELDS, parcel({ firstEarlyReminderDay: '3', secondEarlyReminderDay: '0' }), parcelRulesCross)).toEqual({})
    expect(codes(PARCEL_RULE_FIELDS, parcel({ firstEarlyReminderDay: '4', secondEarlyReminderDay: '4' }), parcelRulesCross)).toEqual({ secondEarlyReminderDay: 'order' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ firstEarlyReminderDay: '5', secondEarlyReminderDay: '4' }), parcelRulesCross)).toEqual({ secondEarlyReminderDay: 'order' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ secondEarlyReminderDay: '60' }), parcelRulesCross)).toEqual({ secondEarlyReminderDay: 'range' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ firstEarlyReminderDay: '1.5' }), parcelRulesCross)).toEqual({ firstEarlyReminderDay: 'integer' })
  })

  it('changement de lieu : vitesse 5–120, coefficient 1–5, frais 0–1 000 000, délai 5–1440', () => {
    expect(codes(DESTINATION_RULE_FIELDS, place({ referenceSpeedKmh: '4' }))).toEqual({ referenceSpeedKmh: 'range' })
    expect(codes(DESTINATION_RULE_FIELDS, place({ referenceSpeedKmh: '121' }))).toEqual({ referenceSpeedKmh: 'range' })
    expect(codes(DESTINATION_RULE_FIELDS, place({ referenceSpeedKmh: '5' }))).toEqual({})
    expect(codes(DESTINATION_RULE_FIELDS, place({ maxRoadFactor: '0,9' }))).toEqual({ maxRoadFactor: 'range' })
    expect(codes(DESTINATION_RULE_FIELDS, place({ maxRoadFactor: '5.01' }))).toEqual({ maxRoadFactor: 'range' })
    expect(codes(DESTINATION_RULE_FIELDS, place({ maxRoadFactor: '1.5' }))).toEqual({})
    expect(codes(DESTINATION_RULE_FIELDS, place({ minimumFee: '1000000.01' }))).toEqual({ minimumFee: 'range' })
    expect(codes(DESTINATION_RULE_FIELDS, place({ consentMinutes: '4' }))).toEqual({ consentMinutes: 'range' })
    expect(codes(DESTINATION_RULE_FIELDS, place({ consentMinutes: '1440' }))).toEqual({})
    expect(codes(DESTINATION_RULE_FIELDS, place({ consentMinutes: '1441' }))).toEqual({ consentMinutes: 'range' })
  })

  it('remise : essais 3–10, blocage 5–1440, alerte 5–100 et pas sous les essais', () => {
    expect(codes(HANDOVER_RULE_FIELDS, handover({ maxAttempts: '2' }), handoverRulesCross)).toEqual({ maxAttempts: 'range' })
    expect(codes(HANDOVER_RULE_FIELDS, handover({ maxAttempts: '8', alertThreshold: '7' }), handoverRulesCross)).toEqual({ alertThreshold: 'alert' })
    expect(codes(HANDOVER_RULE_FIELDS, handover({ blockMinutes: '4' }), handoverRulesCross)).toEqual({ blockMinutes: 'range' })
    expect(codes(HANDOVER_RULE_FIELDS, handover({ alertThreshold: '101' }), handoverRulesCross)).toEqual({ alertThreshold: 'range' })
  })

  it('la devise est choisie dans une liste, jamais saisie', () => {
    expect(codes(PARCEL_RULE_FIELDS, parcel({ currency: 'xaf' }))).toEqual({ currency: 'required' })
    expect(codes(PARCEL_RULE_FIELDS, parcel({ currency: 'EUR' }))).toEqual({})
  })

  it('le corps envoyé porte des nombres et la devise, jamais du texte pour un nombre', () => {
    expect(toBody(PARCEL_RULE_FIELDS, parcel({ recipientChangeFee: '12,5', firstEarlyReminderDay: '0' }))).toEqual({ recipientChangeFee: 12.5, currency: 'XAF', firstEarlyReminderDay: 0, secondEarlyReminderDay: 4 })
    expect(toBody(DESTINATION_RULE_FIELDS, place())).toEqual({ referenceSpeedKmh: 30, maxRoadFactor: 2, minimumFee: 200, consentMinutes: 30 })
  })

  it('seuls les champs réellement modifiés sont repérés (500 et 500.00 sont la même valeur)', () => {
    const current = { recipientChangeFee: 500.0, currency: 'XAF', firstEarlyReminderDay: 1, secondEarlyReminderDay: 4 }
    expect(changes(PARCEL_RULE_FIELDS, current, toDraft(PARCEL_RULE_FIELDS, current))).toEqual([])
    expect(changes(PARCEL_RULE_FIELDS, current, parcel({ recipientChangeFee: '500.00' }))).toEqual([])
    expect(changes(PARCEL_RULE_FIELDS, current, parcel({ recipientChangeFee: '750', secondEarlyReminderDay: '5' })).map((c) => c.key)).toEqual(['recipientChangeFee', 'secondEarlyReminderDay'])
    expect(changes(PARCEL_RULE_FIELDS, undefined, parcel())).toEqual([])
  })

  it('motif : 3 à 500 caractères, espaces de bord ignorés', () => {
    expect(reasonValid('  ab ')).toBe(false)
    expect(reasonValid('abc')).toBe(true)
    expect(reasonValid('x'.repeat(500))).toBe(true)
    expect(reasonValid('x'.repeat(501))).toBe(false)
  })

  it('journal : le avant/après du Core, en objet ou en texte JSON, en ignorant ce qui n’a pas changé', () => {
    const details = { before: { recipientChangeFee: 500, currency: 'XAF' }, after: { recipientChangeFee: 750.0, currency: 'XAF' } }
    expect(diffOf(parseDetails(details))).toEqual([{ key: 'recipientChangeFee', before: '500', after: '750' }])
    expect(diffOf(parseDetails(JSON.stringify(details)))).toEqual([{ key: 'recipientChangeFee', before: '500', after: '750' }])
    expect(diffOf({ before: 'OBSERVE', after: 'ENFORCE' })).toEqual([{ key: '', before: 'OBSERVE', after: 'ENFORCE' }])
    expect(diffOf(parseDetails('pas du json'))).toEqual([])
  })
})

describe('textes : tout ce que les écrans affichent existe en français et en anglais', () => {
  const get = (o: any, path: string) => path.split('.').reduce((a, k) => a?.[k], o)
  const params = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort()
  const sets: Array<[string, typeof PARCEL_RULE_FIELDS, string[]]> = [
    ['admin.parcelRules', PARCEL_RULE_FIELDS, ['fee', 'reminders']],
    ['admin.destinationRules', DESTINATION_RULE_FIELDS, ['route', 'fee', 'answer']],
    ['admin.handover', HANDOVER_RULE_FIELDS, ['limits', 'alert']],
  ]

  it('chaque règle a son libellé, son aide, son groupe et ses textes d’enregistrement', () => {
    for (const m of [fr, en]) {
      for (const [ns, fields, groups] of sets) {
        for (const f of fields) for (const k of ['label', 'hint']) expect(get(m, `${ns}.fields.${f.key}.${k}`), `${ns} ${f.key} ${k}`).toBeTruthy()
        for (const g of groups) for (const k of ['title', 'text']) expect(get(m, `${ns}.groups.${g}.${k}`), `${ns} ${g}`).toBeTruthy()
        for (const k of ['title', 'text', 'done']) expect(get(m, `${ns}.save.${k}`), `${ns} save ${k}`).toBeTruthy()
        expect(get(m, `${ns}.effect`), `${ns} effect`).toContain('{seconds}')
      }
      for (const code of ['required', 'integer', 'number', 'range', 'decimals', 'order', 'alert']) expect(get(m, `admin.rules.errors.${code}`), code).toBeTruthy()
    }
  })

  it('chaque entrée de navigation ajoutée a son libellé', () => {
    const keys = NAV.flatMap((g) => g.items.map((i) => i.key))
    for (const k of ['parcelRules', 'destinationRules', 'supplements']) expect(keys).toContain(k)
    for (const m of [fr, en]) for (const k of keys) expect(get(m, `admin.nav.${k}`), k).toBeTruthy()
  })

  it('mêmes paramètres {nom} en français et en anglais pour ces écrans', () => {
    const scope = /^admin\.(rules|parcelRules|destinationRules|supplements|handover|gate)\./
    const flat = (o: unknown, prefix = ''): string[] => Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]))
    for (const k of flat(fr).filter((k) => scope.test(k))) expect(params(String(get(en, k))), k).toEqual(params(String(get(fr, k))))
  })

  it('libellés honnêtes : « encaissé hors plateforme » et « abandonné », jamais « payé » ni « remboursé »', () => {
    expect(get(fr, 'admin.supplements.outcome.PAID')).toBe('Encaissé hors plateforme')
    expect(get(fr, 'admin.supplements.outcome.WAIVED')).toBe('Abandonné')
    expect(get(en, 'admin.supplements.outcome.PAID')).toBe('Collected outside the platform')
    expect(get(en, 'admin.supplements.outcome.WAIVED')).toBe('Waived')
  })
})

/* ---- faux Core : mêmes contrôles que ParcelRulesService, RecipientSupplementAdminController et AccountGateModeService ---- */

type Call = { method: string; url: string; body: any }
let server: Server
let base = ''
let calls: Call[] = []
let failNext: number | null = null
const state = {
  parcel: { recipientChangeFee: 500, currency: 'XAF', firstEarlyReminderDay: 1, secondEarlyReminderDay: 4 },
  supplements: new Map<string, { id: string; kind: string; feeAmount: number; feeCurrency: string; feeStatus: string }>(),
  gate: 'OBSERVE',
}

function reply(res: import('node:http').ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : undefined
      calls.push({ method: req.method ?? '', url: req.url ?? '', body })
      if (failNext) {
        const status = failNext
        failNext = null
        return reply(res, status, { message: 'indisponible' })
      }
      const url = new URL(req.url ?? '/', 'http://x')
      const reasonOk = typeof body?.reason === 'string' && body.reason.trim().length >= 3 && body.reason.trim().length <= 500
      if (url.pathname === '/api/admin/core/api/v1/admin/parcel-rules') {
        if (req.method === 'GET') return reply(res, 200, state.parcel)
        if (!reasonOk) return reply(res, 400, { detail: 'A reason of 3 to 500 characters is mandatory' })
        const { recipientChangeFee: fee, firstEarlyReminderDay: a, secondEarlyReminderDay: b } = body
        if (fee < 0 || fee > 1_000_000) return reply(res, 400, { detail: 'The fee must be between 0 and 1 000 000' })
        if (a > 0 && b > 0 && a >= b) return reply(res, 400, { detail: 'The first reminder must come before the second' })
        state.parcel = { recipientChangeFee: fee, currency: body.currency, firstEarlyReminderDay: a, secondEarlyReminderDay: b }
        return reply(res, 200, state.parcel)
      }
      if (url.pathname === '/api/admin/core/api/v1/admin/recipient-change-supplements') {
        return reply(res, 200, [...state.supplements.values()].filter((s) => s.feeStatus === 'DUE'))
      }
      const settle = /\/recipient-change-supplements\/([^/]+)\/settle$/.exec(url.pathname)
      if (settle && req.method === 'POST') {
        if (!reasonOk) return reply(res, 400, { code: 'REASON_REQUIRED', message: 'A reason of 3 to 500 characters is mandatory' })
        if (!['PAID', 'WAIVED'].includes(body.outcome)) return reply(res, 400, { code: 'OUTCOME_INVALID', message: 'The outcome is PAID or WAIVED' })
        const line = state.supplements.get(settle[1])
        if (!line) return reply(res, 404, { code: 'SUPPLEMENT_NOT_FOUND', message: 'No such supplement' })
        if (line.feeStatus !== 'DUE') return reply(res, 409, { code: 'SUPPLEMENT_NOT_DUE', message: 'This supplement is already settled' })
        line.feeStatus = body.outcome
        return reply(res, 200, null)
      }
      if (url.pathname === '/api/admin/core/api/v1/admin/account-gate') {
        if (req.method === 'PUT') {
          if (!reasonOk) return reply(res, 400, { detail: 'A reason of 3 to 500 characters is mandatory' })
          state.gate = body.mode
        }
        return reply(res, 200, { mode: state.gate, deploymentDefault: 'OBSERVE', chosenByAdministrator: true, wouldBlock: 3, blocked: 0, registryFailures: 0 })
      }
      reply(res, 404, { message: 'inconnu' })
    })
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const realFetch = globalThis.fetch
  ;(globalThis as any).window = { location: { origin: base, assign: () => {} } }
  globalThis.fetch = ((input: any, init?: any) => realFetch(typeof input === 'string' && input.startsWith('/') ? base + input : input, init)) as typeof fetch
})
afterAll(() => new Promise<void>((ok) => server.close(() => ok())))

describe('faux Core : le client de la console avec les routes de règles colis', () => {
  it('lecture puis écriture : le corps porte les nombres et le motif, le Core confirme', async () => {
    const { get, put, unwrap } = await import('@/lib/admin/client/api')
    calls = []
    const current = unwrap<Record<string, unknown>>(await get('/api/v1/admin/parcel-rules'))
    expect(current.recipientChangeFee).toBe(500)
    const draft = toDraft(PARCEL_RULE_FIELDS, current)
    draft.recipientChangeFee = '750'
    draft.firstEarlyReminderDay = '0'
    await put('/api/v1/admin/parcel-rules', { ...toBody(PARCEL_RULE_FIELDS, draft), reason: 'Revalorisation du tarif' })
    const sent = calls.find((c) => c.method === 'PUT')!
    expect(sent.url).toBe('/api/admin/core/api/v1/admin/parcel-rules')
    expect(sent.body).toEqual({ recipientChangeFee: 750, currency: 'XAF', firstEarlyReminderDay: 0, secondEarlyReminderDay: 4, reason: 'Revalorisation du tarif' })
    expect((unwrap<Record<string, unknown>>(await get('/api/v1/admin/parcel-rules'))).recipientChangeFee).toBe(750)
  })

  it('refus 400 du Core : le message est donné tel quel pour l’afficher dans la fenêtre', async () => {
    const { put, ApiError, errorText } = await import('@/lib/admin/client/api')
    const before = { ...state.parcel }
    const err = await put('/api/v1/admin/parcel-rules', { ...before, firstEarlyReminderDay: 5, secondEarlyReminderDay: 4, reason: 'test' }).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(400)
    expect(errorText(err)).toBe('The first reminder must come before the second')
    expect(state.parcel).toEqual(before)
  })

  it('une écriture n’est JAMAIS rejouée toute seule (503), une lecture l’est une fois', async () => {
    const { put, get } = await import('@/lib/admin/client/api')
    calls = []
    failNext = 503
    await expect(put('/api/v1/admin/parcel-rules', { ...state.parcel, reason: 'essai' })).rejects.toMatchObject({ status: 503 })
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(1)
    calls = []
    failNext = 503
    await get('/api/v1/admin/parcel-rules')
    expect(calls.filter((c) => c.method === 'GET')).toHaveLength(2)
  })

  it('règlement d’un supplément : une seule fois, 409 ensuite, motif obligatoire', async () => {
    const { post, get, unwrapList, ApiError } = await import('@/lib/admin/client/api')
    state.supplements.set('s1', { id: 's1', kind: 'ADDRESS', feeAmount: 800, feeCurrency: 'XAF', feeStatus: 'DUE' })
    state.supplements.set('s2', { id: 's2', kind: 'CONTACT', feeAmount: 500, feeCurrency: 'XAF', feeStatus: 'DUE' })
    expect(unwrapList(await get('/api/v1/admin/recipient-change-supplements', { limit: 25, offset: 0 }))).toHaveLength(2)

    await expect(post('/api/v1/admin/recipient-change-supplements/s1/settle', { outcome: 'PAID', reason: 'ab' })).rejects.toMatchObject({ status: 400, code: 'REASON_REQUIRED' })
    await post('/api/v1/admin/recipient-change-supplements/s1/settle', { outcome: 'PAID', reason: 'Espèces remises au guichet' })
    const again = await post('/api/v1/admin/recipient-change-supplements/s1/settle', { outcome: 'WAIVED', reason: 'Deuxième tentative' }).catch((e) => e)
    expect(again).toBeInstanceOf(ApiError)
    expect(again.status).toBe(409)
    expect(state.supplements.get('s1')!.feeStatus).toBe('PAID')
    expect(unwrapList(await get('/api/v1/admin/recipient-change-supplements'))).toHaveLength(1)
  })

  it('filtre de compte : le mode et le motif partent ensemble, le compteur revient', async () => {
    const { get, put, unwrap } = await import('@/lib/admin/client/api')
    expect(unwrap<any>(await get('/api/v1/admin/account-gate')).mode).toBe('OBSERVE')
    await expect(put('/api/v1/admin/account-gate', { mode: 'ENFORCE', reason: '' })).rejects.toMatchObject({ status: 400 })
    expect(state.gate).toBe('OBSERVE')
    const after = unwrap<any>(await put('/api/v1/admin/account-gate', { mode: 'ENFORCE', reason: 'Observation terminée' }))
    expect(after.mode).toBe('ENFORCE')
    expect(after.wouldBlock).toBe(3)
  })
})

/* ---- rendu : le premier état de chaque écran est un squelette, jamais un écran vide ni une erreur ---- */

describe('écrans : état de chargement rendu dans les deux langues', () => {
  async function render(locale: 'fr' | 'en', make: () => Promise<ReturnType<typeof createElement>>) {
    const { AccountContext } = await import('@/components/admin/account/AccountProvider')
    const { ToastProvider } = await import('@/components/admin/ui/Toast')
    const base = { account: null, refusal: null, canWrite: true, dismissRefusal: () => {}, refresh: async () => {} }
    return renderToStaticMarkup(
      createElement(NextIntlClientProvider as unknown as ComponentType<Record<string, unknown>>, { locale, timeZone: 'UTC', messages: (locale === 'fr' ? fr : en) as never },
        createElement(ToastProvider, null, createElement(AccountContext.Provider, { value: base as never }, await make()))),
    )
  }
  const loaders: Record<string, () => Promise<{ default: unknown }>> = {
    ParcelRules: () => import('@/components/admin/pages/ParcelRules'),
    DestinationRules: () => import('@/components/admin/pages/DestinationRules'),
    Supplements: () => import('@/components/admin/pages/Supplements'),
    AccountGate: () => import('@/components/admin/pages/AccountGate'),
    HandoverRules: () => import('@/components/admin/pages/HandoverRules'),
    MoneyRules: () => import('@/components/admin/pages/MoneyRules'),
    DeliveryOpsRules: () => import('@/components/admin/pages/DeliveryOpsRules'),
    MarketRules: () => import('@/components/admin/pages/MarketRules'),
    Terms: () => import('@/components/admin/pages/Terms'),
  }
  const page = (name: string, props: Record<string, unknown> = {}) => async () => createElement((await loaders[name]()).default as ComponentType<Record<string, unknown>>, props)

  it('chaque écran affiche son titre et un squelette annoncé aux lecteurs d’écran', async () => {
    const cases: Array<[string, string, string, Record<string, unknown>?]> = [
      ['ParcelRules', 'Règles colis', 'Parcel rules'],
      ['DestinationRules', 'Changement de lieu', 'Change of place'],
      ['Supplements', 'Suppléments à régler', 'Supplements to settle'],
      // Onglets des paramètres (l'en-tête est celui de la page Paramètres) : squelette puis journal.
      ['AccountGate', 'Journal des modifications', 'Change journal'],
      ['HandoverRules', 'Durée de garde', 'Holding time', { onOpenThresholds: () => {} }],
      ['MoneyRules', 'Règles d’argent', 'Money rules'],
      ['DeliveryOpsRules', 'Règles de livraison', 'Delivery rules'],
      ['MarketRules', 'Règles du Market', 'Market rules'],
      ['Terms', 'Conditions d’utilisation', 'Terms of use'],
    ]
    for (const [name, titleFr, titleEn, props] of cases) {
      const f = await render('fr', page(name, props))
      expect(f, name).toContain(titleFr)
      expect(f, name).not.toMatch(/Accès refusé|Une erreur/)
      const e = await render('en', page(name, props))
      expect(e, name).toContain(titleEn)
    }
    const html = await render('fr', page('ParcelRules'))
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-busy="true"')
  })
})
