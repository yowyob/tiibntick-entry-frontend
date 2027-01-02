import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'

// Ce que le Core répond à GET /api/v1/admin/payments/platform-wallet, selon `source` (EscrowAdminService#platformWallet).
let answer: Record<string, unknown> | undefined
vi.mock('@/lib/admin/client/use-query', () => ({
  useQuery: () => ({ data: answer, error: undefined, loading: answer === undefined, reload: () => {} }),
}))

const NONE = { configured: false, source: 'NONE', hint: 'No platform wallet: an administrator signs in with the account …' }
const CHOSEN = { configured: true, source: 'CHOSEN', walletId: '5d0b3f0e-1111-4c2a-9a55-0a7a3b6c9d10', valid: true, found: true, balance: 1500, ownerType: 'USER', currency: 'XAF' }
const CONFIGURED = { ...CHOSEN, source: 'CONFIGURED' }

async function render(locale: 'fr' | 'en', value: Record<string, unknown> = {}) {
  const { AccountContext } = await import('@/components/admin/account/AccountProvider')
  const { ToastProvider } = await import('@/components/admin/ui/Toast')
  const { PlatformWallet } = await import('@/components/admin/pages/Money')
  const base = { account: null, refusal: null, canWrite: true, dismissRefusal: () => {}, refresh: async () => {} }
  return renderToStaticMarkup(
    createElement(
      NextIntlClientProvider as unknown as ComponentType<Record<string, unknown>>,
      { locale, timeZone: 'UTC', messages: (locale === 'fr' ? fr : en) as never },
      createElement(ToastProvider, null, createElement(AccountContext.Provider, { value: { ...base, ...value } as never }, createElement(PlatformWallet))),
    ),
  )
}

const w = fr.admin.money.wallet.choose
const we = en.admin.money.wallet.choose
const readOnly = { account: { status: 'SUSPENDED' }, canWrite: false }

describe('plateforme d’administration : définir le portefeuille de la plateforme', () => {
  beforeEach(() => { answer = undefined })

  it('pendant le chargement : pas de bouton, on ne propose rien avant de connaître l’état', async () => {
    const html = await render('fr')
    expect(html).not.toContain(w.set)
    expect(html).not.toContain(w.replace)
  })

  it('aucun portefeuille : le texte traduit explique le refus des paiements et propose « Utiliser mon portefeuille »', async () => {
    answer = NONE
    const f = await render('fr')
    expect(f).toContain(fr.admin.money.wallet.missingTitle)
    expect(f).toContain('tout paiement de livraison est refusé')
    expect(f).toContain(w.title)
    expect(f).toContain(w.set)
    expect(f).not.toContain(w.replace)
    // l’indication anglaise du Core ne s’affiche plus dans une page en français
    expect(f).not.toContain('An administrator signs in')
    const e = await render('en')
    expect(e).toContain(we.set)
    expect(e).not.toContain(we.replace)
  })

  it('portefeuille choisi par un administrateur : on le remplace, et la source est indiquée', async () => {
    answer = CHOSEN
    const f = await render('fr')
    expect(f).toContain(w.replace)
    expect(f).not.toContain(w.fixedTitle)
    expect(f).toContain(fr.admin.money.wallet.source.chosen)
    expect(f).toContain(CHOSEN.walletId)
    const e = await render('en')
    expect(e).toContain(we.replace)
    expect(e).toContain(en.admin.money.wallet.source.chosen)
  })

  it('identifiant réglé dans l’environnement du serveur : aucun bouton, le Core refuserait (409), l’écran l’explique', async () => {
    answer = CONFIGURED
    for (const [html, m, all] of [[await render('fr'), w, fr], [await render('en'), we, en]] as const) {
      expect(html).toContain(m.fixedTitle)
      expect(html).toContain(all.admin.money.wallet.source.configured)
      expect(html).not.toContain(`>${m.set}<`)
      expect(html).not.toContain(`>${m.replace}<`)
    }
  })

  it('compte en lecture seule : le bouton est grisé avec l’explication', async () => {
    answer = NONE
    const html = await render('fr', readOnly)
    const button = html.match(/<button[^>]*>[^<]*(?:<[^>]+>[^<]*)*?Utiliser mon portefeuille/)?.[0] ?? ''
    expect(button).toMatch(/disabled=""/)
    expect(html).toContain('Action indisponible')
  })

  it('mêmes clés et mêmes paramètres dans les deux langues, aucun texte vide', () => {
    const keys = (o: Record<string, unknown>, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v as Record<string, unknown>, `${p}${k}.`) : [`${p}${k}`]))
    const a = keys(fr.admin.money.wallet).sort()
    expect(a).toEqual(keys(en.admin.money.wallet).sort())
    for (const v of Object.values(w)) expect(String(v).trim()).not.toBe('')
    for (const v of Object.values(we)) expect(String(v).trim()).not.toBe('')
  })
})
