import { describe, expect, it } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'
import { NAV } from '@/lib/admin/nav'
import { termsVersionProblem } from '@/lib/admin/terms'
import { DELIVERY_OPS_RULE_FIELDS, MARKET_RULE_FIELDS, MONEY_RULE_FIELDS, changes, toBody, toDraft, validateRules } from '@/lib/admin/rules'

const codes = (fields: typeof MONEY_RULE_FIELDS, draft: Record<string, string>) =>
  Object.fromEntries(Object.entries(validateRules(fields, draft)).map(([k, v]) => [k, v.code]))

const money = (o: Record<string, string> = {}) => ({ cashVarianceThreshold: '500', cashRemitDeadlineHours: '48', agencySharePercent: '20', codMaxAmount: '200000', cancellationFeePercent: '20', unpaidReminderDays: '7', ...o })
const ops = (o: Record<string, string> = {}) => ({ proofRequired: 'false', matchingMaxNotified: '10', compensationCap: '50000', declaredValueIdentityThreshold: '100000', currency: 'XAF', ...o })
const market = (o: Record<string, string> = {}) => ({ commissionRate: '0.1000', quoteExpiryDays: '7', ...o })

describe('règles de la vague 4 : les bornes du Core, montrées avant l’envoi', () => {
  it('les valeurs par défaut du Core sont acceptées', () => {
    expect(codes(MONEY_RULE_FIELDS, money())).toEqual({})
    expect(codes(DELIVERY_OPS_RULE_FIELDS, ops())).toEqual({})
    expect(codes(MARKET_RULE_FIELDS, market())).toEqual({})
  })

  it('argent : écart 0–100 000 000, délai 1–720 h, pourcentages 0–100, rappel 1–365 j', () => {
    expect(codes(MONEY_RULE_FIELDS, money({ cashVarianceThreshold: '-1' }))).toEqual({ cashVarianceThreshold: 'range' })
    expect(codes(MONEY_RULE_FIELDS, money({ cashRemitDeadlineHours: '0' }))).toEqual({ cashRemitDeadlineHours: 'range' })
    expect(codes(MONEY_RULE_FIELDS, money({ cashRemitDeadlineHours: '721' }))).toEqual({ cashRemitDeadlineHours: 'range' })
    expect(codes(MONEY_RULE_FIELDS, money({ agencySharePercent: '100.01' }))).toEqual({ agencySharePercent: 'range' })
    expect(codes(MONEY_RULE_FIELDS, money({ agencySharePercent: '12,5' }))).toEqual({})
    expect(codes(MONEY_RULE_FIELDS, money({ cancellationFeePercent: '20.123' }))).toEqual({ cancellationFeePercent: 'decimals' })
    expect(codes(MONEY_RULE_FIELDS, money({ unpaidReminderDays: '366' }))).toEqual({ unpaidReminderDays: 'range' })
    expect(codes(MONEY_RULE_FIELDS, money({ codMaxAmount: '' }))).toEqual({ codMaxAmount: 'required' })
  })

  it('livraison : livreurs notifiés 1–200, montants 0–1 000 000 000, preuve oui/non', () => {
    expect(codes(DELIVERY_OPS_RULE_FIELDS, ops({ matchingMaxNotified: '0' }))).toEqual({ matchingMaxNotified: 'range' })
    expect(codes(DELIVERY_OPS_RULE_FIELDS, ops({ matchingMaxNotified: '201' }))).toEqual({ matchingMaxNotified: 'range' })
    expect(codes(DELIVERY_OPS_RULE_FIELDS, ops({ compensationCap: '1000000001' }))).toEqual({ compensationCap: 'range' })
    expect(codes(DELIVERY_OPS_RULE_FIELDS, ops({ proofRequired: 'peut-être' }))).toEqual({ proofRequired: 'required' })
  })

  it('Market : commission 0 à 0,5 avec quatre décimales, expiration 1–90 jours', () => {
    expect(codes(MARKET_RULE_FIELDS, market({ commissionRate: '0.5' }))).toEqual({})
    expect(codes(MARKET_RULE_FIELDS, market({ commissionRate: '0.5001' }))).toEqual({ commissionRate: 'range' })
    expect(codes(MARKET_RULE_FIELDS, market({ commissionRate: '0.12345' }))).toEqual({ commissionRate: 'decimals' })
    expect(codes(MARKET_RULE_FIELDS, market({ quoteExpiryDays: '91' }))).toEqual({ quoteExpiryDays: 'range' })
  })

  it('« preuve obligatoire » part au Core en booléen, jamais en texte, et se lit depuis le booléen du Core', () => {
    expect(toBody(DELIVERY_OPS_RULE_FIELDS, ops({ proofRequired: 'true' })).proofRequired).toBe(true)
    expect(toBody(DELIVERY_OPS_RULE_FIELDS, ops()).proofRequired).toBe(false)
    expect(toBody(DELIVERY_OPS_RULE_FIELDS, ops({ currency: ' XAF ' })).currency).toBe('XAF')
    const current = { proofRequired: false, matchingMaxNotified: 10, compensationCap: 50000, declaredValueIdentityThreshold: 100000, currency: 'XAF' }
    expect(toDraft(DELIVERY_OPS_RULE_FIELDS, current).proofRequired).toBe('false')
    expect(changes(DELIVERY_OPS_RULE_FIELDS, current, toDraft(DELIVERY_OPS_RULE_FIELDS, current))).toEqual([])
    expect(changes(DELIVERY_OPS_RULE_FIELDS, current, { ...toDraft(DELIVERY_OPS_RULE_FIELDS, current), proofRequired: 'true' })).toEqual([{ key: 'proofRequired', before: 'false', after: 'true' }])
  })

  it('une commission de 0,1 saisie « 0,10 » ne compte pas comme un changement de 0.1000', () => {
    const current = { commissionRate: 0.1, quoteExpiryDays: 7 }
    expect(changes(MARKET_RULE_FIELDS, current, { commissionRate: '0,10', quoteExpiryDays: '7' })).toEqual([])
  })
})

describe('conditions d’utilisation : la version se contrôle avant l’envoi', () => {
  it('vide = ne rien exiger ; 16 caractères au plus, sans espace', () => {
    expect(termsVersionProblem('')).toBeUndefined()
    expect(termsVersionProblem('  ')).toBeUndefined()
    expect(termsVersionProblem('2027-01')).toBeUndefined()
    expect(termsVersionProblem('x'.repeat(16))).toBeUndefined()
    expect(termsVersionProblem('x'.repeat(17))).toBe('tooLong')
    expect(termsVersionProblem('v 2')).toBe('spaces')
  })
})

describe('textes : les nouveaux écrans existent en français et en anglais', () => {
  const get = (o: any, path: string) => path.split('.').reduce((a, k) => a?.[k], o)
  const params = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort()
  const sets: Array<[string, Array<{ key: string }>, string[]]> = [
    ['admin.moneyRules', MONEY_RULE_FIELDS, ['cash', 'shares', 'cod']],
    ['admin.deliveryOpsRules', DELIVERY_OPS_RULE_FIELDS, ['proof', 'matching', 'value']],
    ['admin.marketRules', MARKET_RULE_FIELDS, ['commission', 'quotes']],
  ]

  it('chaque règle a son libellé, son aide, son groupe et ses textes d’enregistrement', () => {
    for (const m of [fr, en]) {
      for (const [ns, fields, groups] of sets) {
        for (const f of fields) for (const k of ['label', 'hint']) expect(get(m, `${ns}.fields.${f.key}.${k}`), `${ns} ${f.key} ${k}`).toBeTruthy()
        for (const g of groups) for (const k of ['title', 'text']) expect(get(m, `${ns}.groups.${g}.${k}`), `${ns} ${g}`).toBeTruthy()
        for (const k of ['title', 'text', 'done']) expect(get(m, `${ns}.save.${k}`), `${ns} save ${k}`).toBeTruthy()
        for (const k of ['eyebrow', 'title', 'description', 'howTitle', 'how']) expect(get(m, `${ns}.${k}`), `${ns} ${k}`).toBeTruthy()
        expect(get(m, `${ns}.effect`), `${ns} effect`).toContain('{seconds}')
      }
      for (const o of ['true', 'false']) expect(get(m, `admin.deliveryOpsRules.fields.proofRequired.options.${o}`), o).toBeTruthy()
      for (const k of ['eyebrow', 'title', 'description', 'current', 'none', 'accepted', 'publishTitle', 'version', 'published', 'cleared', 'confirmPublish', 'confirmClear', 'errors.tooLong', 'errors.spaces'])
        expect(get(m, `admin.terms.${k}`), `terms ${k}`).toBeTruthy()
    }
  })

  it('les entrées de navigation existent et ont un libellé', () => {
    const keys = NAV.flatMap((g) => g.items.map((i) => i.key))
    for (const k of ['moneyRules', 'deliveryOpsRules', 'marketRules', 'terms']) {
      expect(keys).toContain(k)
      for (const m of [fr, en]) expect(get(m, `admin.nav.${k}`), k).toBeTruthy()
    }
  })

  it('mêmes paramètres {nom} en français et en anglais', () => {
    const scope = /^admin\.(moneyRules|deliveryOpsRules|marketRules|terms)\./
    const flat = (o: unknown, prefix = ''): string[] => Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]))
    for (const k of flat(fr).filter((k) => scope.test(k))) expect(params(String(get(en, k))), k).toEqual(params(String(get(fr, k))))
  })
})

import { MONEY_REASON_MIN, parseRemitted, reconciliationSummary, remittedAmountProblem, varianceKind } from '@/lib/admin/money'

describe('argent : saisies de l’administrateur', () => {
  it('montant remis : requis, nombre, positif, deux décimales au plus, virgule acceptée', () => {
    expect(remittedAmountProblem('')).toBe('required')
    expect(remittedAmountProblem('abc')).toBe('number')
    expect(remittedAmountProblem('-5')).toBe('negative')
    expect(remittedAmountProblem('10.123')).toBe('decimals')
    expect(remittedAmountProblem('0')).toBeUndefined()
    expect(remittedAmountProblem('12 500,50')).toBeUndefined()
    expect(parseRemitted('12 500,50')).toBe(12500.5)
  })

  it('le motif d’une décision sur de l’argent a 10 caractères au moins', () => {
    expect(MONEY_REASON_MIN).toBe(10)
  })

  it('écart de caisse : manque (positif), excédent (négatif), aucun', () => {
    expect(varianceKind(500)).toBe('short')
    expect(varianceKind('-200')).toBe('surplus')
    expect(varianceKind(0)).toBe('none')
    expect(varianceKind(undefined)).toBe('none')
  })

  it('résumé du contrôle : valeurs absentes ramenées à zéro', () => {
    expect(reconciliationSummary({ escrowsChecked: 12, cashChecked: 3, gaps: 1 })).toEqual({ escrowsChecked: 12, cashChecked: 3, gaps: 1 })
    expect(reconciliationSummary(null)).toEqual({ escrowsChecked: 0, cashChecked: 0, gaps: 0 })
  })
})

import { statementFileName, statementMonthProblem } from '@/lib/admin/money'
describe('relevés mensuels', () => {
  it('le mois : AAAA-MM, jamais dans le futur', () => {
    const now = new Date('2026-12-25T10:00:00Z')
    expect(statementMonthProblem('', now)).toBe('required')
    expect(statementMonthProblem('2026-13', now)).toBe('format')
    expect(statementMonthProblem('12/2026', now)).toBe('format')
    expect(statementMonthProblem('2027-01', now)).toBe('future')
    expect(statementMonthProblem('2026-12', now)).toBeUndefined()
    expect(statementMonthProblem('2025-01', now)).toBeUndefined()
  })
  it('nom du fichier CSV', () => {
    expect(statementFileName('6c0f6c2e-1111-4222-8333-444455556666', '2026-11')).toBe('releve-6c0f6c2e-2026-11.csv')
  })
})
