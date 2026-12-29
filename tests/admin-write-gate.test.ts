import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'

/** Rend un composant de la console dans la langue voulue, avec le statut du compte voulu. */
async function render(locale: 'fr' | 'en', value: Record<string, unknown>, make: () => Promise<ReturnType<typeof createElement>>) {
  const { AccountContext } = await import('@/components/admin/account/AccountProvider')
  const { ToastProvider } = await import('@/components/admin/ui/Toast')
  const base = { account: null, refusal: null, canWrite: true, dismissRefusal: () => {}, refresh: async () => {} }
  return renderToStaticMarkup(
    createElement(NextIntlClientProvider as unknown as ComponentType<Record<string, unknown>>, { locale, timeZone: 'UTC', messages: (locale === 'fr' ? fr : en) as never },
      createElement(ToastProvider, null, createElement(AccountContext.Provider, { value: { ...base, ...value } as never }, await make()))),
  )
}
const readOnly = { account: { status: 'RESTRICTED', identityVerified: false }, canWrite: false }

describe('Button : actions d’écriture grisées pour un compte restreint, suspendu ou banni', () => {
  const button = (props: Record<string, unknown>) => async () => createElement((await import('@/components/admin/ui/Button')).default, props as never, 'Enregistrer')

  it('write + compte en lecture seule : désactivé, avec l’explication dans la langue de la page', async () => {
    const f = await render('fr', readOnly, button({ write: true }))
    expect(f).toMatch(/<button[^>]* disabled=""/)
    expect(f).toContain('title="Action indisponible : votre compte est en lecture seule, suspendu ou banni."')
    const e = await render('en', { account: { status: 'BANNED' }, canWrite: false }, button({ write: true }))
    expect(e).toMatch(/<button[^>]* disabled=""/)
    expect(e).toContain('Action unavailable: your account is read-only, suspended or banned.')
  })

  it('write + compte actif ou inconnu (hors console) : actif, sans info-bulle', async () => {
    for (const value of [{}, { account: { status: 'ACTIVE' }, canWrite: true }]) {
      const html = await render('fr', value, button({ write: true }))
      expect(html).not.toMatch(/<button[^>]* disabled=""/)
      expect(html).not.toContain('title=')
    }
  })

  it('un bouton de lecture (sans write) reste actif même en lecture seule : fermer, chercher, réessayer', async () => {
    expect(await render('fr', readOnly, button({}))).not.toMatch(/<button[^>]* disabled=""/)
    expect(await render('fr', readOnly, button({ variant: 'primary' }))).not.toMatch(/<button[^>]* disabled=""/)
  })

  it('un bouton déjà désactivé ou en cours reste désactivé, write ou non', async () => {
    expect(await render('fr', {}, button({ write: true, disabled: true }))).toMatch(/<button[^>]* disabled=""/)
    expect(await render('fr', {}, button({ loading: true }))).toMatch(/<button[^>]* disabled=""/)
  })
})

describe('actions de la console : les primitives partagées sont branchées', () => {
  it('IdActions : le bouton qui ouvre chaque action est grisé en lecture seule, actif sinon', async () => {
    const actions = [{ id: 'a', title: 'Geler', text: 't', fields: [], success: 'ok', run: async () => undefined }]
    const make = async () => createElement((await import('@/components/admin/IdActions')).default, { actions })
    expect(await render('fr', readOnly, make)).toMatch(/<button[^>]* disabled=""/)
    expect(await render('fr', {}, make)).not.toMatch(/<button[^>]* disabled=""/)
  })

  it('CaseActions : chaque décision d’une ligne est grisée en lecture seule', async () => {
    const actions = [{ id: 'ok', label: 'Approuver', run: async () => undefined }, { id: 'no', label: 'Refuser', tone: 'danger' as const, run: async () => undefined }]
    const make = async () => createElement((await import('@/components/admin/cases/CaseActions')).default as ComponentType<Record<string, unknown>>, { row: {}, actions, onDone: () => {} })
    const ro = await render('fr', readOnly, make)
    expect((ro.match(/<button[^>]* disabled=""/g) ?? []).length).toBe(2)
    const ok = await render('fr', {}, make)
    expect((ok.match(/<button[^>]* disabled=""/g) ?? []).length).toBe(0)
  })
})

describe('états d’erreur : « Réessayer » seulement quand un nouvel essai peut servir', () => {
  const state = (error: unknown, extra: Record<string, unknown> = {}) => async () => createElement((await import('@/components/admin/ui/States')).ErrorState as ComponentType<Record<string, unknown>>, { error, onRetry: () => {}, ...extra })
  const forbidden = Object.assign(new Error('Droit manquant'), { status: 403 })
  const refused = (status: string) => Object.assign(new Error('Votre compte est banni'), { status: 403, refusal: { kind: 'ACCOUNT', status } })

  it('accès refusé ordinaire : le bouton reste', async () => {
    const html = await render('fr', {}, state(forbidden))
    expect(html).toContain('Accès refusé')
    expect(html).toContain('Réessayer')
  })

  it('compte banni ou suspendu en cours de session : titre « Compte indisponible », plus de bouton', async () => {
    for (const status of ['BANNED', 'SUSPENDED']) {
      const html = await render('fr', { account: { status } , canWrite: false }, state(forbidden))
      expect(html).toContain('Compte indisponible')
      expect(html).not.toContain('Réessayer')
    }
    const en = await render('en', {}, state(refused('BANNED')))
    expect(en).toContain('Account unavailable')
    expect(en).not.toContain('Try again')
    expect(en).not.toContain('Retry')
  })

  it('compte seulement restreint : une lecture refusée n’a rien à voir avec lui, le bouton reste ; une panne aussi', async () => {
    expect(await render('fr', readOnly, state(forbidden))).toContain('Réessayer')
    expect(await render('fr', { account: { status: 'BANNED' }, canWrite: false }, state(Object.assign(new Error('x'), { status: 502 })))).toContain('Réessayer')
  })

  it('StaleNotice : même règle', async () => {
    const stale = (error: unknown) => async () => createElement((await import('@/components/admin/ui/States')).StaleNotice as ComponentType<Record<string, unknown>>, { error, onRetry: () => {} })
    expect(await render('fr', { account: { status: 'SUSPENDED' }, canWrite: false }, stale(forbidden))).not.toContain('Réessayer')
    expect(await render('fr', {}, stale(forbidden))).toContain('Réessayer')
  })
})

describe('identité exigée : périmètre lu du corps du Core, repli sinon', () => {
  const notice = (scope?: string) => async () => createElement((await import('@/components/admin/account/AccountNotice')).default as ComponentType)
  const withScope = (scope?: string) => ({ refusal: { kind: 'IDENTITY', code: 'IDENTITY_REQUIRED', scope } })

  it('avec scope : le texte du périmètre, en français et en anglais ; sans scope ou scope inconnu : le texte général', async () => {
    const delivery = await render('fr', withScope('DELIVERY'), notice())
    expect(delivery).toContain('accepter une livraison')
    expect(await render('en', withScope('WITHDRAWAL'), notice())).toContain('withdraw money')
    expect(await render('fr', withScope('RELAY_OPS'), notice())).toContain('point relais')
    const general = 'Cette action demande une identité vérifiée'
    expect(await render('fr', withScope(undefined), notice())).toContain(general)
    expect(await render('fr', withScope('QUELQUE_CHOSE_DE_NOUVEAU'), notice())).toContain(general)
    expect(delivery).not.toContain(general)
  })
})
