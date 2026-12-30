import { describe, expect, it } from 'vitest'
import fr from '@/messages/admin.fr.json'
import en from '@/messages/admin.en.json'
import { NAV } from '@/lib/admin/nav'
import { dataRequestState, exportFileName, periodProblem } from '@/lib/admin/compliance'

const keys = (o: any, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]))

describe('conformité : bornes du Core montrées avant l’envoi', () => {
  it('période', () => {
    expect(periodProblem('2026-12-01', '2026-12-30')).toBeNull()
    expect(periodProblem('', '2026-12-30')).toBe('required')
    expect(periodProblem('2026-12-30', '2026-12-01')).toBe('order')
    expect(periodProblem('2025-01-01', '2026-12-30')).toBe('tooLong')
    expect(periodProblem('2026-01-01', '2026-12-31')).toBeNull()
  })
  it('nom du fichier et état d’une demande', () => {
    expect(exportFileName('credit-notes', '2026-12-01', '2026-12-30')).toBe('credit-notes-2026-12-01-2026-12-30.csv')
    expect(dataRequestState({ status: 'PENDING', overdue: true })).toBe('overdue')
    expect(dataRequestState({ status: 'PENDING' })).toBe('pending')
    expect(dataRequestState({ status: 'COMPLETED' })).toBe('done')
  })
  it('mêmes clés en français et en anglais, entrée de menu présente', () => {
    expect(keys((fr as any).admin.compliance).sort()).toEqual(keys((en as any).admin.compliance).sort())
    expect(JSON.stringify(NAV)).toContain('/admin/compliance')
    expect((fr as any).admin.nav.compliance).toBeTruthy()
    expect((en as any).admin.nav.compliance).toBeTruthy()
  })
})
