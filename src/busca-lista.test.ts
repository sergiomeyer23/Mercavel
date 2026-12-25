import { describe, expect, it } from 'vitest'
import { cestaDoTexto, cestaParaTexto, limparItens } from './context/BasketContext'
import { buscarNaLista, lerBusca, melhoresPrecos, tamanhosDe } from './busca-lista'
import { idGenerico, lerGenerico, precosGenericos, produtoGenerico, tamanhoDe } from './generico'
import { totaisPorMercado } from './lista'
import type { Price, Product } from './types'

const produto = (id: string, name: string, quantity: number, quantityUnit = 'G'): Product => ({
  id, name, brand: '', ean: '', unit: quantityUnit, quantity, quantityUnit, categoryId: 'cat-mercearia',
})
const preco = (productId: string, marketId: string, price: number): Price => ({
  id: `${productId}-${marketId}`, productId, marketId, price, priceType: 'ONLINE', collectedAt: '2026-12-25',
  source: '', sourceUrl: '', availability: 'IN_STOCK', marketOriginalCategory: null, marketEan: null,
  marketProductName: null, marketBrand: null,
})

const produtos = [
  produto('a', 'Café Melitta Tradicional 500g', 500),
  produto('b', 'Café Pilão Vácuo 500g', 500),
  produto('c', 'Café Pelé 250g', 250),
  produto('d', 'Café Solúvel Pilão 100g', 100),
  produto('e', 'Bebida Láctea sabor Café 200ml', 200, 'ML'),
  produto('f', 'Achocolatado Nescafé 400g', 400),
  produto('g', 'Café Solúvel Sachê 10g', 10),
]
const precos: Price[] = [
  preco('a', 'm1', 30), preco('a', 'm2', 28), preco('b', 'm1', 25), preco('c', 'm1', 15),
  preco('d', 'm1', 9), preco('e', 'm2', 3), preco('g', 'm1', 2),
]
const precosDe = (id: string) => precos.filter((p) => p.productId === id).sort((x, y) => x.price - y.price)
const menor = (id: string) => precosDe(id)[0]?.price

describe('busca na lista', () => {
  it('café mostra só o que é café, com o em pó primeiro', () => {
    const grupos = buscarNaLista(lerBusca('cafe').palavras, produtos)
    expect(grupos.map((g) => g.tipo.nome)).toEqual(['Café em pó', 'Café solúvel'])
  })

  it('separa o tamanho do texto', () => {
    expect(lerBusca('arroz 5kg')).toEqual({ palavras: ['arroz'], tamanho: '5000g' })
    expect(lerBusca('leite 1,5 L')).toEqual({ palavras: ['leite'], tamanho: '1500ml' })
  })

  it('ranking do mais barato; misturando tamanhos vale o preço por grama', () => {
    const po = produtos.slice(0, 3)
    expect(tamanhosDe(po)).toEqual(['500g', '250g'])
    expect(melhoresPrecos(po, menor, '500g').map((m) => m.produto.id)).toEqual(['b', 'a'])
    expect(melhoresPrecos([produtos[3], produtos[6]], menor, null).map((m) => m.produto.id)).toEqual(['d', 'g'])
  })

  it('pacote "1 un" que traz várias unidades não entra por tamanho', () => {
    expect(tamanhoDe(produto('p', 'Papel Higiênico Leve 16 Pague 15', 1, 'UN'))).toBeNull()
  })
})

describe('item genérico', () => {
  const id = idGenerico('cafe-em-po', '500g')

  it('cada mercado usa o mais barato e diz qual produto entrou', () => {
    const linhas = precosGenericos(id, produtos, precosDe).sort((x, y) => x.price - y.price)
    expect(linhas.find((l) => l.marketId === 'm1')).toMatchObject({ price: 25, origemId: 'b' })
    expect(linhas.find((l) => l.marketId === 'm2')).toMatchObject({ price: 28, origemId: 'a' })
    expect(linhas.find((l) => l.marketId === 'm3')).toBeUndefined()
  })

  it('soma junto com produto específico', () => {
    const precoDe = (pid: string, m: string) =>
      (pid === id ? precosGenericos(id, produtos, precosDe).sort((x, y) => x.price - y.price) : precosDe(pid))
        .find((l) => l.marketId === m)?.price
    const totais = totaisPorMercado([{ productId: id, qtd: 2 }, { productId: 'd', qtd: 1 }], ['m1', 'm2'], precoDe)
    expect(totais[0]).toMatchObject({ marketId: 'm1', total: 59, completo: true })
    expect(totais[1]).toMatchObject({ marketId: 'm2', total: 56, completo: false })
  })

  it('sobrevive ao localStorage e ao link compartilhado', () => {
    const itens = [{ productId: id, qtd: 2 }, { productId: 'd', qtd: 1 }]
    expect(limparItens(JSON.parse(JSON.stringify(itens)))).toEqual(itens)
    expect(cestaDoTexto(cestaParaTexto(itens))).toEqual(itens)
    expect(produtoGenerico(id)?.name).toBe('Café em pó 500 g (mais barato de cada mercado)')
  })

  it('recusa id inventado ou tipo variado', () => {
    expect(lerGenerico('tipo~temperos~50g')).toBeNull()
    expect(lerGenerico('tipo~nada~50g')).toBeNull()
    expect(produtoGenerico('tipo~cafe-em-po~muito')).toBeNull()
  })
})
