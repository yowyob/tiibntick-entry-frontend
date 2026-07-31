import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import LegalDocument from '@/components/legal/LegalDocument'
import { privacyFr, privacyEn } from '@/content/legal'

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'legalPages' })
  return {
    title: t('privacy.metaTitle'),
    description: t('privacy.metaDescription'),
  }
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('legalPages')
  const doc = locale === 'en' ? privacyEn : privacyFr

  return (
    <LegalDocument
      doc={doc}
      backLabel={t('backHome')}
      tocLabel={t('toc')}
      metaLabels={{
        version: t('meta.version'),
        effectiveDate: t('meta.effectiveDate'),
        status: t('meta.status'),
        code: t('meta.code'),
        publisher: t('meta.publisher'),
      }}
    />
  )
}
