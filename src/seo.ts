// SEO do site: endereço público, entradas do sitemap, robots e título/descrição de cada produto.
// Usado por src/app/sitemap.ts, src/app/robots.ts e generateMetadata da página de produto.

// SITE_URL define o endereço; na Vercel, sem ele, vale o domínio de produção do projeto
export function urlDoSite(env: Record<string, string | undefined> = process.env): string {
  if (env.SITE_URL) return env.SITE_URL.replace(/\/+$/, '')
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
  return 'http://localhost:3000'
}

const PAGINAS_FIXAS = ['/', '/supermercados', '/bomba', '/medivel', '/categorias', '/mercados', '/clubes', '/quedas', '/medivel/meus-remedios', '/cesta', '/dashboard', '/precificacao', '/contribuir', '/privacidade', '/creditos', '/gasolina-mais-barata-cascavel', '/etanol-cascavel', '/gas-de-cozinha-cascavel']

export interface EntradaDoSitemap {
  url: string
  lastModified?: string
  changeFrequency: 'daily' | 'weekly'
  priority: number
}

// páginas principais, todas as categorias, todos os mercados e todas as páginas de produto
export function entradasDoSitemap(
  site: string,
  base: { categorias: { slug: string }[]; mercados: { slug: string }[]; produtos: { id: string }[] },
  ultimaColeta?: string,
): EntradaDoSitemap[] {
  const lastModified = ultimaColeta && !Number.isNaN(Date.parse(ultimaColeta)) ? ultimaColeta.slice(0, 10) : undefined
  const entrada = (caminho: string, changeFrequency: 'daily' | 'weekly', priority: number): EntradaDoSitemap => ({
    url: site + (caminho === '/' ? '/' : caminho),
    ...(lastModified ? { lastModified } : {}),
    changeFrequency,
    priority,
  })
  return [
    ...PAGINAS_FIXAS.map((c) => entrada(c, c === '/' ? 'daily' : 'weekly', c === '/' ? 1 : 0.6)),
    ...base.categorias.map((c) => entrada(`/categoria/${encodeURIComponent(c.slug)}`, 'weekly', 0.6)),
    ...base.mercados.map((m) => entrada(`/mercado/${encodeURIComponent(m.slug)}`, 'weekly', 0.6)),
    ...base.produtos.map((p) => entrada(`/produto/${encodeURIComponent(p.id)}`, 'daily', 0.8)),
  ]
}

export function regrasDoRobots(site: string) {
  return { rules: [{ userAgent: '*', allow: '/' }], sitemap: `${site}/sitemap.xml` }
}

const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// título e descrição próprios de cada produto, com o nome e o menor preço da coleta
export function metadadosDoProduto(nome: string, menor: { valor: number; mercados: number } | null) {
  if (!menor) {
    return {
      title: `${nome} - Mercavel`,
      description: `Preço de ${nome} nos supermercados de Cascavel (PR), com a data e o link de cada coleta.`,
    }
  }
  return {
    title: `${nome} a partir de ${brl(menor.valor)} - Mercavel`,
    description:
      `${nome}: menor preço ${brl(menor.valor)} entre ${menor.mercados} supermercados de Cascavel (PR). ` +
      'Compare o preço em cada mercado e veja o histórico dos últimos 30 dias.',
  }
}
