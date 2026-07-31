'use client'

import { useTranslations } from 'next-intl'
import { ArrowRight, Check } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import {
  PLATFORM_SLUGS,
  PLATFORM_ACCENTS,
  type PlatformSlug,
} from '@/lib/platforms'
import { usePlatformIcons } from '@/lib/hooks'
import Reveal from '@/components/ui/Reveal'
import PlatformIllustration from '@/components/home/PlatformIllustration'
import clsx from 'clsx'

export default function PlatformsSection() {
  const t = useTranslations('platforms')
  const icons = usePlatformIcons()

  return (
    <section id="platforms" className="bg-[#F7F6F4]">
      <div className="container-main max-w-2xl mx-auto pt-20 sm:pt-24 lg:pt-28 pb-6 text-center">
        <p className="text-brand-600 font-semibold text-sm uppercase tracking-wider mb-3">
          {t('sectionLabel')}
        </p>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
          {t('sectionTitle')}
        </h2>
      </div>

      <div className="flex flex-col">
        {PLATFORM_SLUGS.map((slug, index) => (
          <PlatformBand
            key={slug}
            slug={slug}
            index={index}
            icons={icons}
            t={t}
          />
        ))}
      </div>
    </section>
  )
}

function PlatformBand({
  slug,
  index,
  icons,
  t,
}: {
  slug: PlatformSlug
  index: number
  icons: ReturnType<typeof usePlatformIcons>
  t: ReturnType<typeof useTranslations<'platforms'>>
}) {
  const accent = PLATFORM_ACCENTS[slug]
  const Icon = icons[slug]
  const features = t.raw(`${slug}.features`) as string[]
  const imageLeft = index % 2 === 0

  return (
    <article
      className={clsx(
        'relative overflow-hidden border-t border-stone-200/80',
        index % 2 === 0 ? 'bg-white' : 'bg-[#F7F6F4]',
      )}
    >
      <div className="container-main py-14 sm:py-16 lg:py-20">
        <div
          className={clsx(
            'grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center',
            !imageLeft && 'lg:[&>*:first-child]:order-2',
          )}
        >
          <Reveal delay={40} className="relative">
            <div className="aspect-[5/3.5] w-full overflow-hidden rounded-3xl shadow-lg shadow-stone-900/10 ring-1 ring-stone-200/70">
              <PlatformIllustration slug={slug} />
            </div>
          </Reveal>

          <Reveal delay={80} className="relative">
            <div className="flex items-center gap-3 mb-5">
              <div
                className={clsx(
                  'w-12 h-12 rounded-xl flex items-center justify-center border',
                  accent.bg,
                  accent.border,
                )}
              >
                <Icon size={22} className={accent.text} />
              </div>
              <span className={clsx('text-xs font-semibold px-2.5 py-1 rounded-full', accent.badge)}>
                {t(`${slug}.category`)}
              </span>
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight mb-3">
              {t(`${slug}.name`)}
            </h3>
            <p className="text-stone-500 text-base leading-relaxed mb-6 max-w-lg">
              {t(`${slug}.tagline`)}
            </p>

            <ul className="space-y-2.5 mb-8">
              {features.map((feature) => (
                <li key={feature} className="flex items-center gap-2.5 text-sm text-stone-600">
                  <Check size={15} className={clsx('shrink-0', accent.text)} />
                  {feature}
                </li>
              ))}
            </ul>

            <Link
              href={`/platforms/${slug}`}
              className={clsx(
                'inline-flex items-center gap-2 text-sm font-semibold transition-opacity hover:opacity-80',
                accent.text,
              )}
            >
              {t('discover')}
              <ArrowRight size={14} />
            </Link>
          </Reveal>
        </div>
      </div>
    </article>
  )
}
