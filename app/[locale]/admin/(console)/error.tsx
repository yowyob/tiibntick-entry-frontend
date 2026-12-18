'use client'

import { useEffect } from 'react'
import { ErrorState } from '@/components/admin/ui/States'

/** Une page qui plante garde la navigation de la console et propose de la relancer. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error])
  return <ErrorState error={error} onRetry={reset} />
}
