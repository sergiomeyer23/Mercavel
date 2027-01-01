import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import Script from 'next/script'
import type { ReactNode } from 'react'
import Layout from '../components/Layout'
import { MaviWidget } from '../components/mavi/MaviWidget'
import { CestaProvider } from '../context/BasketContext'
import { urlDoSite } from '../seo'
import '../styles/global.css'

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-inter',
})

const TITULO = 'Mercavel - Compare preços de supermercados em Cascavel (PR)'

export const metadata: Metadata = {
  metadataBase: new URL(urlDoSite()),
  title: TITULO,
  description:
    'Mercavel: comparador de preços de supermercados de Cascavel (PR). Veja em qual mercado a sua cesta sai mais barata e de onde vem cada preço.',
  icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' }, apple: '/apple-touch-icon.png' },
  referrer: 'strict-origin-when-cross-origin',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    title: TITULO,
    description: 'Veja em qual mercado a sua cesta sai mais barata, com a data e o link de cada preço.',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#219f5b',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body>
        <CestaProvider>
          <Layout>{children}</Layout>
          <MaviWidget />
        </CestaProvider>
        {/* Vercel Web Analytics (sem cookies): o script só existe na Vercel, por isso só entra no build de lá */}
        {process.env.VERCEL === '1' && (
          <>
            <Script id="va-init" strategy="afterInteractive">
              {'window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}'}
            </Script>
            <Script src="/_vercel/insights/script.js" strategy="afterInteractive" defer />
          </>
        )}
      </body>
    </html>
  )
}
