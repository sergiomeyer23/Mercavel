import { beforeAll, describe, expect, it } from 'vitest'
import { resumoHomeNoServidor } from './servidor'
import { carregarDados, categories, mercadosComPrecos, prices, products } from './data'
import { fotoDaCategoria, montarResumoHome, PADROES_DESTAQUE } from './resumo-home'
import { acharProdutoComparavel, mediaValores, precosDoProduto } from './utils'
import type { Price, Product } from './types'

const produto = (extra: Partial<Product>): Product => ({
  id: 'p1',
  name: 'Produto 1',
  brand: 'Marca',
  ean: null,
  unit: 'un',
  quantity: 1,
  quantityUnit: 'un',
  categoryId: 'cat-mercearia',
  imageUrl: 'https://exemplo.com/foto.png',
  ...extra,
})

const preco = (extra: Partial<Price>): Price => ({
  id: 'pr1',
  productId: 'p1',
  marketId: 'muffato',
  price: 10,
  priceType: 'ONLINE',
  collectedAt: '2026-12-06T09:00:00Z',
  source: 'muffato',
  sourceUrl: null,
  availability: 'IN_STOCK',
  marketOriginalCategory: null,
  marketEan: null,
  marketProductName: null,
  marketBrand: null,
  ...extra,
})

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

  it('a foto da categoria vem do resumo: produto real dela, com foto', () => {
    const produtos = [
      produto({ id: 'arroz', categoryId: 'cat-mercearia', imageUrl: 'https://exemplo.com/arroz.png' }),
      produto({ id: 'feijao', categoryId: 'cat-mercearia', imageUrl: 'https://exemplo.com/feijao.png' }),
      produto({ id: 'carne', categoryId: 'cat-carnes', imageUrl: null }),
    ]
    const precos = [
      preco({ productId: 'arroz', marketId: 'muffato', price: 20 }),
      preco({ productId: 'arroz', marketId: 'festval', price: 21 }),
      preco({ productId: 'feijao', marketId: 'muffato', price: 8 }),
      preco({ productId: 'carne', marketId: 'muffato', price: 30 }),
    ]
    const r = montarResumoHome(
      [
        { id: 'cat-mercearia', name: 'Mercearia', slug: 'mercearia', description: '', parentCategoryId: null },
        { id: 'cat-carnes', name: 'Carnes', slug: 'carnes', description: '', parentCategoryId: null },
      ],
      produtos,
      precos,
    )
    // o arroz está em 2 mercados e o feijão em 1: a foto da Mercearia é a do arroz
    expect(r.fotoPorCategoria['cat-mercearia']).toBe('https://exemplo.com/arroz.png')
    // a carne não tem foto: a categoria fica sem foto no resumo e o site usa o emoji
    expect(r.fotoPorCategoria['cat-carnes']).toBeUndefined()
  })
})

describe('fotoDaCategoria', () => {
  it('escolhe o produto comparado em mais mercados, com foto', () => {
    const a = produto({ id: 'a', imageUrl: 'https://exemplo.com/a.png' })
    const b = produto({ id: 'b', imageUrl: 'https://exemplo.com/b.png' })
    const c = produto({ id: 'c', imageUrl: null })
    const precos = [
      preco({ productId: 'a', marketId: 'muffato', price: 10 }),
      preco({ productId: 'a', marketId: 'festval', price: 11 }),
      preco({ productId: 'b', marketId: 'muffato', price: 9 }),
      preco({ productId: 'c', marketId: 'muffato', price: 8 }),
      preco({ productId: 'c', marketId: 'festval', price: 8 }),
      preco({ productId: 'c', marketId: 'atacadao', price: 8 }),
    ]
    const disponiveis = (id: string) => precos.filter((pr) => pr.productId === id)
    expect(fotoDaCategoria('cat-mercearia', [a, b, c], disponiveis)).toBe('https://exemplo.com/a.png')
  })
  it('um item do dia a dia ganha de um produto em mais mercados', () => {
    const arroz = produto({ id: 'arroz', name: 'Arroz Sabor Sul 5kg', imageUrl: 'https://exemplo.com/arroz.png' })
    const barra = produto({ id: 'barra', name: 'Barra de Cereais Nutry 22g', imageUrl: 'https://exemplo.com/barra.png' })
    const precos = [
      preco({ productId: 'arroz', marketId: 'muffato', price: 19 }),
      preco({ productId: 'arroz', marketId: 'festval', price: 20 }),
      preco({ productId: 'barra', marketId: 'muffato', price: 2 }),
      preco({ productId: 'barra', marketId: 'festval', price: 2 }),
      preco({ productId: 'barra', marketId: 'atacadao', price: 2 }),
    ]
    const disponiveis = (id: string) => precos.filter((pr) => pr.productId === id)
    expect(fotoDaCategoria('cat-mercearia', [barra, arroz], disponiveis)).toBe('https://exemplo.com/arroz.png')
  })
  it('desempata pelo menor preço e depois pelo id', () => {
    const a = produto({ id: 'b', imageUrl: 'https://exemplo.com/b.png' })
    const b = produto({ id: 'a', imageUrl: 'https://exemplo.com/a.png' })
    const precos = [
      preco({ productId: 'a', marketId: 'muffato', price: 10 }),
      preco({ productId: 'b', marketId: 'muffato', price: 10 }),
    ]
    const disponiveis = (id: string) => precos.filter((pr) => pr.productId === id)
    expect(fotoDaCategoria('cat-mercearia', [a, b], disponiveis)).toBe('https://exemplo.com/a.png')
  })
  it('sem foto em nenhum produto: null', () => {
    const a = produto({ id: 'a', imageUrl: null })
    expect(fotoDaCategoria('cat-mercearia', [a], (id) => [preco({ productId: id })])).toBeNull()
    expect(fotoDaCategoria('cat-mercearia', [], () => [])).toBeNull()
  })
})
