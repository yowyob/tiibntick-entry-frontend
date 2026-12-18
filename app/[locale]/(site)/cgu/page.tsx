import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import LegalDocument from '@/components/legal/LegalDocument'
import { cguFr, cguEn } from '@/content/legal'

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'legalPages' })
  return {
    title: t('cgu.metaTitle'),
    description: t('cgu.metaDescription'),
  }
}

export default async function CguPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('legalPages')
  const doc = locale === 'en' ? cguEn : cguFr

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
