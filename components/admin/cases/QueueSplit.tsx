'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import Tabs from '../ui/Tabs'

/**
 * Une page à deux vues : la file « à traiter » (cartes) et la liste complète. Les deux restent montées pour que la
 * pastille de la file indique le nombre de demandes dès l'ouverture de la page.
 */
export default function QueueSplit({
  queueLabel,
  allLabel,
  queue,
  all,
  initial = 'queue',
}: {
  queueLabel: ReactNode
  allLabel: ReactNode
  queue: (setCount: (n: number) => void) => ReactNode
  all: ReactNode
  initial?: 'queue' | 'all'
}) {
  const [tab, setTab] = useState<'queue' | 'all'>(initial)
  const [count, setCount] = useState<number>()
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={(v) => setTab(v as 'queue' | 'all')} items={[{ id: 'queue', label: queueLabel, count }, { id: 'all', label: allLabel }]} />
      <div hidden={tab !== 'queue'}>{queue(setCount)}</div>
      <div hidden={tab !== 'all'}>{all}</div>
    </div>
  )
}
