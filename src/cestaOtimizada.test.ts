import { describe, expect, it } from 'vitest'
import { dividirCesta } from './cestaOtimizada'
import type { Oferta } from './cestaOtimizada'
import { carregarDados, mercadosComPrecos, products } from './data'
import { precosDoProduto } from './utils'

// exemplo inventado só pro teste (não são preços da base)
const tabela: Record<string, Oferta[]> = {
  arroz: [
    { marketId: 'a', price: 20 },
    { marketId: 'b', price: 25 },
  ],
  leite: [
    { marketId: 'a', price: 6 },
    { marketId: 'b', price: 4.5 },
  ],
  cafe: [
    { marketId: 'a', price: 15 },
    { marketId: 'b', price: 15 },
  ],
}
const ofertas = (id: string) => tabela[id] ?? []

describe('dividirCesta', () => {
  it('compra cada item onde é mais barato e mostra a economia contra o mercado único mais barato', () => {
    const r = dividirCesta(
      [
        { productId: 'arroz', qtd: 1 },
        { productId: 'leite', qtd: 4 },
        { productId: 'cafe', qtd: 1 },
      ],
      ofertas,
      ['a', 'b'],
    )
    // a: 20 + 24 + 15 = 59; b: 25 + 18 + 15 = 58 -> referência b
    expect(r.referencia).toMatchObject({ marketId: 'b', total: 58, faltantes: [] })
    // dividida: arroz em a (20), leite em b (18), café empata e fica na referência (b)
    expect(r.total).toBe(53)
    expect(r.compras.map((c) => [c.marketId, c.itens.map((i) => i.productId)])).toEqual([
      ['b', ['leite', 'cafe']],
      ['a', ['arroz']],
    ])
    expect(r.economia).toBe(5)
    expect(r.economiaPct).toBeCloseTo((5 / 58) * 100)
  })

  it('avisa o que falta em cada mercado e o que nenhum mercado tem', () => {
    const r = dividirCesta(
      [
        { productId: 'arroz', qtd: 1 },
        { productId: 'feijao', qtd: 1 },
      ],
      (id) => (id === 'arroz' ? [{ marketId: 'a', price: 20 }] : []),
      ['a', 'b'],
    )
    expect(r.semPreco).toEqual(['feijao'])
    expect(r.mercados).toEqual([
      { marketId: 'a', total: 20, itens: 1, faltantes: ['feijao'] },
      { marketId: 'b', total: 0, itens: 0, faltantes: ['arroz', 'feijao'] },
    ])
    expect(r.referencia?.marketId).toBe('a')
    expect(r.economia).toBe(0)
  })

  it('sem mercado completo, compara só os itens que a referência tem', () => {
    const r = dividirCesta(
      [
        { productId: 'x', qtd: 1 },
        { productId: 'y', qtd: 1 },
        { productId: 'z', qtd: 1 },
      ],
      (id) =>
        ({
          x: [
            { marketId: 'a', price: 10 },
            { marketId: 'b', price: 8 },
          ],
          y: [{ marketId: 'a', price: 5 }],
          z: [{ marketId: 'b', price: 3 }],
        })[id] ?? [],
      ['a', 'b'],
    )
    // a tem x e y (15); b tem x e z (11): empate em itens, fica o mais barato (b)
    expect(r.referencia).toMatchObject({ marketId: 'b', total: 11, faltantes: ['y'] })
    expect(r.total).toBe(16)
    expect(r.totalComparavel).toBe(11)
    expect(r.economia).toBe(0)
  })

  it('ignora mercado fora da lista e cesta vazia não quebra', () => {
    const r = dividirCesta([{ productId: 'arroz', qtd: 2 }], ofertas, ['b'])
    expect(r.total).toBe(50)
    const vazia = dividirCesta([], ofertas, ['a', 'b'])
    expect(vazia).toMatchObject({ total: 0, compras: [], referencia: null, economia: null })
  })

  it('nunca fica mais cara que o mercado único, com produtos reais da base', async () => {
    await carregarDados()
    const itens = products.slice(0, 40).map((p, i) => ({ productId: p.id, qtd: (i % 3) + 1 }))
    const r = dividirCesta(
      itens,
      (id) => precosDoProduto(id),
      mercadosComPrecos.map((m) => m.id),
    )
    expect(r.economia).not.toBeNull()
    expect(r.economia!).toBeGreaterThanOrEqual(0)
    for (const m of r.mercados.filter((m) => m.faltantes.length === 0)) {
      expect(r.total).toBeLessThanOrEqual(m.total + 1e-9)
    }
  })
})
