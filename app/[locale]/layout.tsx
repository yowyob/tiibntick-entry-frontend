import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { SiteConfigProvider } from '@/components/providers/SiteConfigProvider'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { THEME_INIT_SCRIPT } from '@/lib/theme'
import { getSiteConfig } from '@/lib/site-config'
import '../globals.css'

type Props = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    title: t('title'),
    description: t('description'),
    icons: {
      icon: [
        { url: '/brand/favicon.ico', sizes: 'any' },
        { url: '/brand/icon-32.png', type: 'image/png', sizes: '32x32' },
        { url: '/brand/icon-192.png', type: 'image/png', sizes: '192x192' },
      ],
      apple: '/brand/icon-180.png',
    },
  }
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params
  if (!routing.locales.includes(locale as Locale)) notFound()

  setRequestLocale(locale)
  const messages = await getMessages()
  const siteConfig = getSiteConfig()

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider>
            <SiteConfigProvider config={siteConfig}>
              {children}
            </SiteConfigProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
