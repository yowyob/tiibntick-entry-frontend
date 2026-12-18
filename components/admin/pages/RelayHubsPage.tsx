'use client'

import { useTranslations } from 'next-intl'
import RelayHubs from '../relay/RelayHubs'
import { PageHeader } from '../ui/Layout'

export default function RelayHubsPage() {
  const t = useTranslations('admin.relayHubs')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <RelayHubs />
    </>
  )
}
