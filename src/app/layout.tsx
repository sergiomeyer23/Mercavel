import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import type { ReactNode } from 'react'
import Layout from '../components/Layout'
import { CestaProvider } from '../context/BasketContext'
import { urlDoSite } from '../seo'
import '../styles/global.css'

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
    <html lang="pt-BR">
      <head>
        {/* mesma fonte (Inter) e do mesmo jeito que o site em Vite carregava */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>
        <CestaProvider>
          <Layout>{children}</Layout>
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
