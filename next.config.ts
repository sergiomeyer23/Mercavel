import { fileURLToPath } from 'node:url'
import type { NextConfig } from 'next'

// mesmas proteções que o site em Vite tinha no <meta> do index.html, agora como cabeçalho HTTP.
// script-src precisa de 'unsafe-inline' porque o Next coloca os dados da página em <script> inline
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  // as fotos dos produtos vêm da VTEX dos mercados (vteximg/vtexassets) e da Mercafacil
  // (phygital-files); sem liberar aqui, o navegador coleta a URL mas bloqueia a imagem.
  // a foto da etiqueta dos envios vem do Supabase por URL assinada (mesmo host do projeto),
  // então o host precisa estar aqui também
  "img-src 'self' data: blob: https://*.vteximg.com.br https://*.vtexassets.com https://phygital-files.mercafacil.com https://mwmnunypetmfgoswocup.supabase.co",
  // a tabela nutricional busca no Open Food Facts quando a página do produto abre; os envios
  // de preço de gôndola falam com o Supabase (banco + Storage das fotos das etiquetas)
  "connect-src 'self' https://world.openfoodfacts.org https://mwmnunypetmfgoswocup.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

// Liga /?cenario=<nome>, a home com dados semeados dos testes visuais. Na Vercel fica sempre desligado:
// preço de cenário não pode chegar à produção.
const HARNESS_E2E = process.env.MERCAVEL_HARNESS_E2E === '1' && !process.env.VERCEL
const EXTENSOES_DE_PAGINA = ['tsx', 'ts', 'jsx', 'js']

const config: NextConfig = {
  pageExtensions: HARNESS_E2E ? ['harness.tsx', ...EXTENSOES_DE_PAGINA] : EXTENSOES_DE_PAGINA,
  async rewrites() {
    if (!HARNESS_E2E) return []
    // reescrita, e não link direto: o endereço continua "/", que é o que a Mavi e o aviso conferem
    const cenario = { type: 'query' as const, key: 'cenario', value: '(?<cenario>[a-z-]+)' }
    return { beforeFiles: [{ source: '/', has: [cenario], destination: '/harness-home/:cenario' }] }
  },
  adapterPath: fileURLToPath(new URL('./scripts/adapter-lista-offline.mjs', import.meta.url)),
  // a raiz do projeto é esta pasta (há outro package-lock.json numa pasta acima, fora do repositório)
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  // as URLs antigas do GitHub Pages ficavam em /Mercavel/...: mandam pro mesmo caminho na raiz
  async redirects() {
    return [
      { source: '/Mercavel', destination: '/', permanent: true },
      { source: '/Mercavel/:caminho*', destination: '/:caminho*', permanent: true },
    ]
  },
  async headers() {
    // em desenvolvimento o Next usa eval no recarregamento: o CSP vale só no build de produção
    if (process.env.NODE_ENV !== 'production') return []
    return [
      {
        source: '/lista/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'Service-Worker-Allowed', value: '/lista' },
        ],
      },
      {
        source: '/dados/busca-indice.json',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
      {
        source: '/:caminho*',
        headers: [
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ]
  },
}

export default config
