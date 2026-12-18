import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./i18n/request.ts')

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      // TiiBnTick Freelancer a été fusionnée dans TiiBnTick Go : l'ancienne page renvoie vers Go.
      { source: '/:locale(fr|en)/platforms/freelancer', destination: '/:locale/platforms/go', permanent: true },
    ]
  },
}

export default withNextIntl(nextConfig)
