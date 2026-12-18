import './admin.css'
import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import SlowLoader from '@/components/admin/ui/SlowLoader'
import { ToastProvider } from '@/components/admin/ui/Toast'

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'admin.meta' })
  return {
    title: { default: t('title'), template: `%s · ${t('title')}` },
    description: t('description'),
    // L'administration n'a rien à faire dans un moteur de recherche.
    robots: { index: false, follow: false, nocache: true },
  }
}

export default async function AdminLayout({ children, params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <div className="adm min-h-screen">
      <ToastProvider>
        {children}
        <SlowLoader />
      </ToastProvider>
    </div>
  )
}
