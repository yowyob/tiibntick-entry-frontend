import { getRequestConfig } from 'next-intl/server'
import { routing } from './routing'

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale
  if (!locale || !routing.locales.includes(locale as 'fr' | 'en')) {
    locale = routing.defaultLocale
  }

  // Le site vitrine et la plateforme d'administration ont chacun leur fichier de messages.
  const site = (await import(`../messages/${locale}.json`)).default
  const admin = (await import(`../messages/admin.${locale}.json`)).default

  return { locale, messages: { ...site, ...admin } }
})
