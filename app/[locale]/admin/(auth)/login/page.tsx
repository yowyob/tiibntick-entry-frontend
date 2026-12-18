import { getTranslations, setRequestLocale } from 'next-intl/server'
import type { Metadata } from 'next'
import LoginView from '@/components/admin/auth/LoginView'
import ConfigMissing from '@/components/admin/shell/ConfigMissing'
import { redirect } from '@/i18n/navigation'
import { AdminConfigError } from '@/lib/admin/server/config'
import { hasSessionCookie, readSession } from '@/lib/admin/server/session'
import { ssoConfig } from '@/lib/admin/server/sso/config'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'admin.login' })
  return { title: t('metaTitle') }
}

export default async function AdminLoginPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  try {
    if (await readSession()) redirect({ href: '/admin', locale })
  } catch (err) {
    if (err instanceof AdminConfigError) return <ConfigMissing />
    throw err
  }
  // Un cookie présent mais refusé = session expirée ou close par inactivité : le portail redemandera le mot de passe.
  return <LoginView sso={ssoConfig() !== null} stale={await hasSessionCookie()} />
}
