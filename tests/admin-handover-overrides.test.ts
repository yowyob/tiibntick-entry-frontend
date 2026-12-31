import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'
import { NAV } from '@/lib/admin/nav'

const flat = (o: unknown, prefix = ''): string[] =>
  Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]))
const get = (o: any, path: string) => path.split('.').reduce((a, k) => a?.[k], o)

describe('supervision des remises et dérogations des relais', () => {
  it('les deux écrans sont dans la navigation, avec un libellé fr et en', () => {
    const keys = NAV.flatMap((g) => g.items.map((i) => i.key))
    for (const k of ['relayOverrides', 'handoverSupervision']) {
      expect(keys).toContain(k)
      for (const m of [fr, en]) expect(get(m, `admin.nav.${k}`), k).toBeTruthy()
    }
  })

  it('mêmes clés en français et en anglais, sans texte vide', () => {
    for (const ns of ['handoverSupervision', 'relayOverrides']) {
      const a = flat((fr as any).admin[ns]).sort()
      const b = flat((en as any).admin[ns]).sort()
      expect(b, ns).toEqual(a)
      for (const k of a) {
        expect(String(get((fr as any).admin[ns], k)).trim(), `${ns}.${k} fr`).not.toBe('')
        expect(String(get((en as any).admin[ns], k)).trim(), `${ns}.${k} en`).not.toBe('')
      }
    }
  })

  it('les étapes et résultats du Core ont tous un libellé', () => {
    for (const m of [fr, en]) {
      for (const s of ['PICKUP', 'DELIVERY', 'RELAY_DEPOSIT', 'RELAY_EXIT', 'RELAY_RETRIEVAL']) expect(get(m, `admin.handoverSupervision.steps.${s}`), s).toBeTruthy()
      for (const o of ['OK', 'WRONG_CODE', 'BLOCKED']) expect(get(m, `admin.handoverSupervision.outcomes.${o}`), o).toBeTruthy()
      for (const k of ['CLOSED', 'FULL']) expect(get(m, `admin.relayOverrides.kind.${k}`), k).toBeTruthy()
    }
  })

  it('les écrans appellent les routes du Core et ne demandent jamais un code', () => {
    const a = readFileSync('components/admin/pages/HandoverSupervision.tsx', 'utf8')
    expect(a).toContain('/api/v1/admin/handover-alerts')
    expect(a).toContain('/api/v1/admin/handover-alerts/journal')
    expect(a).toMatch(/unblock/)
    expect(a).not.toMatch(/otp|confirmationCode/i)
    expect(readFileSync('components/admin/pages/RelayOverrides.tsx', 'utf8')).toContain('/api/v1/geo/relay-overrides')
  })
})
