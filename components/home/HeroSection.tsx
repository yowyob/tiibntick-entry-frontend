'use client'

import { useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import { Gift, ArrowRight, MapPin } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { useSiteConfig } from '@/components/providers/SiteConfigProvider'

const SeasonalBanner = dynamic(() => import('./SeasonalBanner'), { ssr: false })
const HeroCanvas = dynamic(() => import('./hero3d/HeroCanvas'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 bg-canvas">
      <div className="absolute inset-0 bg-hero-gradient" />
    </div>
  ),
})

export default function HeroSection() {
  const t = useTranslations('hero')
  const { urls, seasonalNoel } = useSiteConfig()

  return (
    <section className="relative min-h-[100svh] flex items-center pt-16 overflow-hidden bg-canvas">
      {/* Full-bleed 3D maquette */}
      <div className="absolute inset-0 z-0">
        <HeroCanvas />
        {/* Soft left veil so typography stays readable */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-canvas via-canvas/85 to-transparent w-full max-w-3xl lg:max-w-[55%]" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-canvas/90 to-transparent" />
      </div>

      {seasonalNoel && <SeasonalBanner />}

      <div className="container-main relative z-10 py-16 lg:py-24 w-full">
        <div className="max-w-xl lg:max-w-lg text-left">
          {seasonalNoel && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/30 bg-amber-50/90 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300 text-sm font-medium mb-6 animate-fade-up backdrop-blur-sm">
              <Gift size={16} className="shrink-0" />
              <span>{t('seasonalOffer')}</span>
            </div>
          )}

          {seasonalNoel && (
            <p className="text-brand-600 font-semibold text-sm uppercase tracking-widest mb-3 animate-fade-up">
              {t('seasonalBadge')}
            </p>
          )}

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] mb-4 animate-fade-up text-stone-900">
            <span className="block">{t('titleLine1')}</span>
            <span className="block bg-gradient-to-r from-brand-500 via-brand-600 to-amber-500 bg-clip-text text-transparent">
              {t('titleLine2')}
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-stone-700 font-medium mb-2 animate-fade-up">
            {t('subtitle')}
          </p>
          <p className="text-stone-500 max-w-md mb-10 leading-relaxed animate-fade-up">
            {t('description')}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 animate-fade-up">
            <ButtonLink href={urls.sendParcel} external variant="primary">
              {t('sendNow')}
              <ArrowRight size={16} />
            </ButtonLink>
            <ButtonLink href={urls.tracking} external variant="secondary">
              <MapPin size={16} />
              {t('trackParcel')}
            </ButtonLink>
          </div>

          <div className="mt-10 flex items-center gap-3 animate-fade-up">
            <span className="inline-flex h-2 w-2 rounded-full bg-brand-500 shadow-glow-sm" />
            <span className="text-sm font-medium text-stone-600">{t('sceneAgency')}</span>
            <span className="text-stone-300">·</span>
            <span className="text-xs text-stone-400">{t('sceneSoon')}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
