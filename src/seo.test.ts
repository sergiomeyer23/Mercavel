import { describe, expect, it } from 'vitest'
import { categories, markets } from './data'
import { gerarRobots, gerarSitemap, rotasPrincipais, SITE_PADRAO } from './seo'

describe('sitemap', () => {
  const rotas = rotasPrincipais(categories, markets)

  it('tem as páginas principais, todas as categorias e todos os mercados', () => {
    expect(rotas).toEqual(expect.arrayContaining(['', 'categorias/', 'mercados/', 'cesta/', 'dashboard/', 'contribuir/']))
    for (const c of categories) expect(rotas).toContain(`categoria/${c.slug}/`)
    for (const m of markets) expect(rotas).toContain(`mercado/${m.slug}/`)
    expect(new Set(rotas).size).toBe(rotas.length)
  })

  it('gera XML válido com o endereço do GitHub Pages e a data da coleta', () => {
    const xml = gerarSitemap(SITE_PADRAO, ['', 'cesta/'], '2026-12-03T11:42:18.538Z')
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(xml).toContain('<loc>https://sergiomeyer23.github.io/Mercavel/</loc>')
    expect(xml).toContain('<loc>https://sergiomeyer23.github.io/Mercavel/cesta/</loc>')
    expect(xml.match(/<lastmod>2026-12-03<\/lastmod>/g)).toHaveLength(2)
    expect(xml.match(/<url>/g)).toHaveLength(2)
  })

  it('escapa caracteres especiais e aceita site sem barra no fim', () => {
    const xml = gerarSitemap('https://exemplo.com/a', ['x&y/'])
    expect(xml).toContain('<loc>https://exemplo.com/a/x&amp;y/</loc>')
    expect(xml).not.toContain('<lastmod>')
  })
})

describe('robots.txt', () => {
  it('libera tudo e aponta pro sitemap', () => {
    expect(gerarRobots(SITE_PADRAO)).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://sergiomeyer23.github.io/Mercavel/sitemap.xml\n',
    )
  })
})
