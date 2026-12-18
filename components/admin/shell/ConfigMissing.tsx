import { getTranslations } from 'next-intl/server'
import { getAdminConfig } from '@/lib/admin/server/config'
import { BrandMark } from './Brand'

/** Affiché quand les variables d'environnement serveur ne sont pas posées : dit lesquelles manquent, sans jamais en afficher la valeur. */
export default async function ConfigMissing() {
  const t = await getTranslations('admin.config')
  const cfg = getAdminConfig()
  const missing = [
    !cfg.coreUrl && 'TNT_CORE_URL',
    !cfg.clientId && 'TNT_ADMIN_CLIENT_ID',
    !cfg.apiKey && 'TNT_ADMIN_API_KEY',
    cfg.sessionSecret.length < 32 && 'ADMIN_SESSION_SECRET',
  ].filter(Boolean) as string[]
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md">
        <BrandMark size={36} />
        <h1 className="mt-6 font-adm-serif text-[34px] leading-tight text-adm-ink">{t('title')}</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-adm-mute">{t('text')}</p>
        <ul className="mt-6 divide-y divide-adm-hair rounded-xl border border-adm-line bg-adm-panel">
          {missing.map((name) => (
            <li key={name} className="px-4 py-2.5 font-adm-mono text-[12.5px] text-adm-ink">{name}=</li>
          ))}
        </ul>
        <p className="mt-4 text-[12.5px] text-adm-faint">{t('hint')}</p>
      </div>
    </div>
  )
}
