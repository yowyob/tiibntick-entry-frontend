'use client'

import { useEffect } from 'react'
import { track } from '@/lib/admin/client/activity'
import { Skeleton } from '../ui/Layout'
import { Loading, SkeletonCards } from '../ui/States'

/** Squelette d'une page de la console pendant son ouverture ; comptée par l'animation d'attente longue. */
export default function RoutePending() {
  useEffect(() => {
    let done = () => {}
    void track(() => new Promise<void>((resolve) => (done = resolve)))
    return () => done()
  }, [])
  return (
    <div className="space-y-8">
      <Loading>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-9 w-72" />
        <Skeleton className="mt-4 h-4 w-full max-w-xl" />
      </Loading>
      <SkeletonCards count={6} />
    </div>
  )
}
