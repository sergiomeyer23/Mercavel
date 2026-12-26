import { describe, expect, it } from 'vitest'
import { categories, markets } from './data'
import produtosJson from './data/products.json'
import { entradasDoSitemap, metadadosDoProduto, regrasDoRobots, urlDoSite } from './seo'
import { menorPrecoNoServidor, produtoNoServidor, produtosDoServidor } from './servidor'

const SITE = 'https://mercavel.vercel.app'

describe('urlDoSite', () => {
  it('usa SITE_URL, depois o domínio de produção da Vercel, depois localhost', () => {
    expect(urlDoSite({ SITE_URL: 'https://exemplo.com/' })).toBe('https://exemplo.com')
    expect(urlDoSite({ VERCEL_PROJECT_PRODUCTION_URL: 'mercavel.vercel.app' })).toBe(SITE)
    expect(urlDoSite({})).toBe('http://localhost:3000')
  })
})

describe('sitemap', () => {
  const produtos = produtosJson as { id: string }[]
  const entradas = entradasDoSitemap(SITE, { categorias: categories, mercados: markets, produtos }, '2026-12-03T11:42:18.538Z')
  const urls = entradas.map((e) => e.url)

  it('tem as páginas principais, todas as categorias, todos os mercados e todos os produtos', () => {
    for (const c of ['/', '/supermercados', '/bomba', '/medivel', '/categorias', '/mercados', '/clubes', '/lista', '/dashboard', '/precificacao', '/contribuir', '/creditos']) {
      expect(urls).toContain(SITE + c)
    }
    expect(urls).not.toContain(SITE + '/cesta')
    for (const c of categories) expect(urls).toContain(`${SITE}/categoria/${c.slug}`)
    for (const m of markets) expect(urls).toContain(`${SITE}/mercado/${m.slug}`)
    for (const p of produtos) expect(urls).toContain(`${SITE}/produto/${p.id}`)
    expect(entradas).toHaveLength(16 + categories.length + markets.length + produtos.length)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it('marca a data da última coleta e não inventa data quando não há', () => {
    expect(entradas.every((e) => e.lastModified === '2026-12-03')).toBe(true)
    const semData = entradasDoSitemap(SITE, { categorias: [], mercados: [], produtos: [] })
    expect(semData.every((e) => e.lastModified === undefined)).toBe(true)
  })
})

describe('robots', () => {
  it('libera tudo e aponta pro sitemap', () => {
    expect(regrasDoRobots(SITE)).toEqual({
      rules: [{ userAgent: '*', allow: '/' }],
      sitemap: `${SITE}/sitemap.xml`,
    })
  })
})

describe('metadados do produto', () => {
  it('título e descrição com o nome e o menor preço da base', () => {
    const produto = produtosDoServidor[0]
    const menor = menorPrecoNoServidor(produto.id)
    expect(menor).not.toBeNull()
    const { title, description } = metadadosDoProduto(produto.name, menor)
    const preco = menor!.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    expect(title).toContain(produto.name)
    expect(title).toContain(preco)
    expect(description).toContain(preco)
    expect(description).toContain(`${menor!.mercados} supermercados`)
  })
  it('sem preço não inventa valor', () => {
    expect(metadadosDoProduto('Arroz', null).title).toBe('Arroz - Mercavel')
  })
  it('acha produto pelo id e pelo final do id (link antigo)', () => {
    const p = produtosDoServidor[0]
    expect(produtoNoServidor(p.id)).toBe(p)
    expect(produtoNoServidor('nome-antigo' + p.id.slice(p.id.lastIndexOf('-')))).toBe(p)
    expect(produtoNoServidor('nao-existe-zzzzzz')).toBeUndefined()
  })
})
