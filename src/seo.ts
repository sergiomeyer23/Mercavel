// sitemap.xml e robots.txt do site publicado. Gerados no build (vite.config.ts), com a lista de
// categorias e mercados da base, e copiados pra dist/

// endereço público do site no GitHub Pages
export const SITE_PADRAO = 'https://sergiomeyer23.github.io/Mercavel/'

const PAGINAS_FIXAS = ['', 'categorias/', 'mercados/', 'cesta/', 'dashboard/', 'contribuir/']

// caminhos relativos à raiz do site, terminando em "/" (cada um vira uma pasta com index.html no build,
// pra o GitHub Pages responder 200 em vez do 404 que ele dá nas rotas do React)
export function rotasPrincipais(categorias: { slug: string }[], mercados: { slug: string }[]): string[] {
  return [
    ...PAGINAS_FIXAS,
    ...categorias.map((c) => `categoria/${encodeURIComponent(c.slug)}/`),
    ...mercados.map((m) => `mercado/${encodeURIComponent(m.slug)}/`),
  ]
}

const comBarra = (site: string) => (site.endsWith('/') ? site : site + '/')

const escaparXml = (texto: string) =>
  texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ultimaColeta: ISO da coleta mais recente; vira o lastmod (só a data)
export function gerarSitemap(site: string, rotas: string[], ultimaColeta?: string): string {
  const base = comBarra(site)
  const data = ultimaColeta && !Number.isNaN(Date.parse(ultimaColeta)) ? ultimaColeta.slice(0, 10) : null
  const urls = rotas.map((rota) => {
    const linhas = [`    <loc>${escaparXml(base + rota)}</loc>`]
    if (data) linhas.push(`    <lastmod>${data}</lastmod>`)
    linhas.push(`    <changefreq>${rota === '' ? 'daily' : 'weekly'}</changefreq>`)
    return `  <url>\n${linhas.join('\n')}\n  </url>`
  })
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
  )
}

export function gerarRobots(site: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${comBarra(site)}sitemap.xml\n`
}
