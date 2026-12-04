import { beforeAll, describe, expect, it } from 'vitest'
import { resumoHomeNoServidor } from './servidor'
import { carregarDados, categories, mercadosComPrecos, prices, products } from './data'
import { montarResumoHome, PADROES_DESTAQUE } from './resumo-home'
import { acharProdutoComparavel, mediaValores, precosDoProduto } from './utils'

beforeAll(() => carregarDados())

describe('resumo da home', () => {
  it('dá os mesmos números que a home calculava com a base inteira', () => {
    const r = montarResumoHome(categories, products, prices)
    expect(r.totalProdutos).toBe(products.length)
    expect(r.totalPrecos).toBe(prices.length)
    expect([...r.mercadosComPrecos].sort()).toEqual(mercadosComPrecos.map((m) => m.id).sort())
    for (const cat of categories) {
      expect(r.produtosPorCategoria[cat.id] ?? 0).toBe(products.filter((p) => p.categoryId === cat.id).length)
    }
    // média por categoria, do jeito antigo
    const antigas = categories
      .map((cat) => {
        const ids = new Set(products.filter((p) => p.categoryId === cat.id).map((p) => p.id))
        const valores = prices.filter((pr) => ids.has(pr.productId) && pr.availability === 'IN_STOCK').map((pr) => pr.price)
        return { categoryId: cat.id, media: mediaValores(valores) }
      })
      .filter((m) => m.media !== null)
      .sort((a, b) => (b.media ?? 0) - (a.media ?? 0))
    expect(r.medias.map((m) => m.categoryId)).toEqual(antigas.map((m) => m.categoryId))
    r.medias.forEach((m, i) => expect(m.media).toBeCloseTo(antigas[i].media!))
  })

  it('escolhe os mesmos destaques, com os preços já ordenados', () => {
    const r = montarResumoHome(categories, products, prices)
    const esperados = PADROES_DESTAQUE.map((p) => acharProdutoComparavel(p)).filter((p) => p !== undefined)
    expect(r.destaques.map((d) => d.produto.id)).toEqual(esperados.map((p) => p.id))
    for (const d of r.destaques) expect(d.precos).toEqual(precosDoProduto(d.produto.id))
  })

  it('o resumo que a home recebe no build é igual ao cálculo com a base do site', () => {
    expect(JSON.parse(JSON.stringify(resumoHomeNoServidor()))).toEqual(JSON.parse(JSON.stringify(montarResumoHome(categories, products, prices))))
  })
})
