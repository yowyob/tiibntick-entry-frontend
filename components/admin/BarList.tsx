'use client'

import clsx from 'clsx'
import { useLocale } from 'next-intl'
import { formatNumber } from '@/lib/admin/client/format'
import { Status, toneOf } from './ui/Status'

const FILL = { ok: 'bg-adm-ok/70', warn: 'bg-adm-warn/70', bad: 'bg-adm-bad/60', info: 'bg-adm-info/60', neutral: 'bg-adm-faint/50' }

/** Répartition par statut : libellé, valeur, et une barre fine proportionnelle au plus grand effectif. */
export default function BarList({ data }: { data: Record<string, number> | undefined }) {
  const locale = useLocale()
  const entries = Object.entries(data ?? {}).filter(([, n]) => typeof n === 'number').sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...entries.map(([, n]) => n))
  return (
    <ul className="space-y-3.5">
      {entries.map(([k, n], i) => (
        <li key={k}>
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <Status value={k} />
            <span className="tnum font-medium text-adm-ink">{formatNumber(n, locale)}</span>
          </div>
          <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-adm-hair">
            <div className={clsx('adm-rise h-full rounded-full', FILL[toneOf(k)])} style={{ width: `${(n / max) * 100}%`, ['--i' as string]: i }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
