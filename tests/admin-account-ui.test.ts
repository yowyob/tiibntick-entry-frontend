import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'

const flat = (o: unknown, prefix = ''): string[] =>
  Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]))
const get = (o: any, path: string) => path.split('.').reduce((a, k) => a?.[k], o)
const params = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort()

describe('textes de la plateforme d’administration', () => {
  it('mêmes clés en français et en anglais, sans texte vide', () => {
    expect(flat(fr).sort()).toEqual(flat(en).sort())
    for (const k of flat(fr)) { expect(String(get(fr, k)).trim(), `fr ${k}`).not.toBe(''); expect(String(get(en, k)).trim(), `en ${k}`).not.toBe('') }
  })

  it('mêmes paramètres {nom} dans les deux langues pour le compte, la connexion et le changement d’espace', () => {
    for (const k of flat(fr).filter((k) => /^admin\.(account|login\.errors|workspace\.errors)\./.test(k))) {
      expect(params(String(get(en, k))), k).toEqual(params(String(get(fr, k))))
    }
  })

  it('chaque code de compte que le serveur peut renvoyer à la connexion a son texte', () => {
    for (const code of ['ACCOUNT_BANNED', 'ACCOUNT_SUSPENDED', 'ACCOUNT_RESTRICTED']) {
      for (const m of [fr, en]) {
        expect(get(m, `admin.login.errors.${code}`), code).toBeTruthy()
        expect(get(m, `admin.workspace.errors.${code}`), code).toBeTruthy()
      }
    }
  })
})

describe('bandeau du compte dans la console', () => {
  const render = async (locale: 'fr' | 'en', value: Record<string, unknown>) => {
    const messages = locale === 'fr' ? fr : en
    const { AccountContext } = await import('@/components/admin/account/AccountProvider')
    const AccountNotice = (await import('@/components/admin/account/AccountNotice')).default
    const base = { account: null, refusal: null, canWrite: true, dismissRefusal: () => {}, refresh: async () => {} }
    return renderToStaticMarkup(
      createElement(NextIntlClientProvider as unknown as ComponentType<Record<string, unknown>>, { locale, timeZone: 'UTC', messages: messages as never },
        createElement(AccountContext.Provider, { value: { ...base, ...value } as never }, createElement(AccountNotice))),
    )
  }

  it('rien pour un compte actif ou inconnu', async () => {
    expect(await render('fr', { account: { status: 'ACTIVE', identityVerified: true } })).toBe('')
    expect(await render('fr', {})).toBe('')
  })

  it('banni : motif, aide et bouton vers le support, en français comme en anglais', async () => {
    const account = { status: 'BANNED', statusReason: 'Fraude avérée', identityVerified: false }
    const f = await render('fr', { account, canWrite: false })
    expect(f).toContain('Votre compte est banni')
    expect(f).toContain('Motif : Fraude avérée')
    expect(f).toContain('Écrire au support')
    const e = await render('en', { account, canWrite: false })
    expect(e).toContain('Your account is banned')
    expect(e).toContain('Reason: Fraude avérée')
    expect(e).toContain('Write to support')
  })

  it('suspendu avec une fin, et restreint (en lecture seule)', async () => {
    const s = await render('fr', { account: { status: 'SUSPENDED', statusUntil: '2027-01-05T10:00:00Z', identityVerified: false } })
    expect(s).toMatch(/suspendu jusqu’au .*2027/)
    const r = await render('en', { account: { status: 'RESTRICTED', identityVerified: false } })
    expect(r).toContain('read-only')
    expect(r).toContain('Write to support')
  })

  it('identité exigée : explication et bouton « Masquer »', async () => {
    const html = await render('fr', { refusal: { kind: 'IDENTITY', code: 'IDENTITY_REQUIRED', scope: 'DELIVERY' } })
    expect(html).toContain('Une identité vérifiée est nécessaire')
    expect(html).toContain('Masquer')
  })
})
