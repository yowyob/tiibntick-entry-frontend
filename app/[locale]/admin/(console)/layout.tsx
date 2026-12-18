import { setRequestLocale } from 'next-intl/server'
import AdminShell from '@/components/admin/shell/AdminShell'
import ConfigMissing from '@/components/admin/shell/ConfigMissing'
import { redirect } from '@/i18n/navigation'
import { AdminConfigError } from '@/lib/admin/server/config'
import { readSession } from '@/lib/admin/server/session'

export const dynamic = 'force-dynamic'

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> }

/** Garde de la console : sans session valide, retour à l'écran de connexion. */
export default async function ConsoleLayout({ children, params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  let session
  try {
    session = await readSession()
  } catch (err) {
    if (err instanceof AdminConfigError) return <ConfigMissing />
    throw err
  }
  if (!session) redirect({ href: '/admin/login', locale })
  return <AdminShell user={session!.user}>{children}</AdminShell>
}
