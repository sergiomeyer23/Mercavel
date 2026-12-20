import { describe, expect, it } from 'vitest'
import { precoEfetivo, precosComClube, precosDisponiveis } from './calculos'
import type { Price } from './types'

const preco = (
  marketId: string,
  price: number,
  clube?: number,
  estoque: Price['availability'] = 'IN_STOCK',
): Price => ({
  id: marketId,
  productId: 'p',
  marketId,
  price,
  ...(clube ? { club: { price: clube, name: 'Clubi', condition: null, until: null } } : {}),
  priceType: 'ONLINE',
  collectedAt: '2026-12-20',
  source: marketId,
  sourceUrl: null,
  availability: estoque,
  marketOriginalCategory: null,
  marketEan: null,
  marketProductName: null,
  marketBrand: null,
})

// o Muffato é o mais barato no preço normal; com clube, o Irani passa na frente
const lista = [
  preco('muffato', 10),
  preco('irani', 12, 8),
  preco('festval', 11),
  preco('riviera', 13, 5, 'OUT_OF_STOCK'),
]
const ordem = (precos: Price[]) => precos.map((p) => p.marketId)

describe('preço de clube na comparação', () => {
  it('com clube, o menor preço manda na ordem', () => {
    const precos = precosComClube(lista)
    expect(ordem(precos)).toEqual(['irani', 'muffato', 'festval'])
    expect(precoEfetivo(precos[0])).toBe(8)
  })
  it('"ignorar preços de clube" compara só o preço normal', () => {
    const precos = precosComClube(lista, 'sem-clube')
    expect(ordem(precos)).toEqual(['muffato', 'festval', 'irani'])
    expect(precoEfetivo(precos[2], 'sem-clube')).toBe(12)
  })
  it('"só preços de clube" deixa só quem tem preço de clube em estoque', () => {
    expect(ordem(precosComClube(lista, 'so-clube'))).toEqual(['irani'])
  })
  it('médias, histórico e cesta seguem no preço normal', () => {
    expect(precosDisponiveis(lista).map((p) => p.price)).toEqual([10, 11, 12])
  })
})
