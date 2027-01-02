import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'

// Ce que le Core répond à GET /api/v1/admin/notifications/channel-plan (D-429 ajoute `platformSender`).
let answer: Record<string, unknown> | undefined
vi.mock('@/lib/admin/client/use-query', () => ({
  useQuery: () => ({ data: answer, error: undefined, loading: answer === undefined, reload: () => {} }),
}))

const PLAN = { kinds: { LIVE: { channels: ['IN_APP'], withoutAddress: ['IN_APP'], smsOnlyIfWhatsappFailed: false, overridden: false } }, dedupeSeconds: 30 }

async function render(locale: 'fr' | 'en') {
  const { Plan } = await import('@/components/admin/pages/Notifications')
  return renderToStaticMarkup(
    createElement(
      NextIntlClientProvider as unknown as ComponentType<Record<string, unknown>>,
      { locale, timeZone: 'UTC', messages: (locale === 'fr' ? fr : en) as never },
      createElement(Plan),
    ),
  )
}

const s = fr.admin.notifications.plan.sender
const se = en.admin.notifications.plan.sender

describe('plateforme d’administration : expéditeur des notifications (D-429)', () => {
  beforeEach(() => { answer = undefined })

  it('un Core plus ancien, sans `platformSender` : le plan des canaux s’affiche sans bandeau', async () => {
    answer = PLAN
    const html = await render('fr')
    expect(html).toContain('LIVE')
    expect(html).not.toContain(s.title)
  })

  it('accepté : on dit que les messages partent par la route de plateforme', async () => {
    answer = { ...PLAN, platformSender: { mode: 'AUTO', state: 'ACCEPTED' } }
    const f = await render('fr')
    expect(f).toContain(s.title)
    expect(f).toContain('partent par la route de plateforme')
    const e = await render('en')
    expect(e).toContain(se.title)
    expect(e).toContain('go through the platform route')
  })

  it('refusé : on explique ce qu’il manque côté Kernel et quand le Core réessaie', async () => {
    answer = { ...PLAN, platformSender: { mode: 'AUTO', state: 'REFUSED', retryAt: '2027-01-02T10:05:00Z' } }
    const f = await render('fr')
    expect(f).toContain('refuse encore la route de plateforme')
    expect(f).toContain('compte de service')
    expect(f).toContain(new Date('2027-01-02T10:05:00Z').toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }))
    expect(f).not.toContain('{retryAt}')
    expect(await render('en')).toContain('still refuses the platform route')
  })

  it('pas encore essayé, désactivé, forcé et refusé : chaque cas a son texte, sans clé brute', async () => {
    for (const [value, fragment] of [
      [{ mode: 'AUTO', state: 'UNKNOWN' }, 'Aucun envoi'],
      [{ mode: 'OFF', state: 'UNKNOWN' }, 'désactivée'],
      [{ mode: 'ON', state: 'REFUSED' }, 'ne partent pas'],
    ] as const) {
      answer = { ...PLAN, platformSender: value }
      const html = await render('fr')
      expect(html).toContain(fragment)
      expect(html).not.toContain('admin.notifications.plan.sender')
    }
  })

  it('les deux langues ont exactement les mêmes clés', () => {
    expect(Object.keys(se).sort()).toEqual(Object.keys(s).sort())
  })
})
