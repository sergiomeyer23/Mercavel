import { describe, expect, it } from 'vitest'
import { agruparPorClube, clubesSemOferta, ordenarOfertas, slugDoClube } from './clubes'
import type { Price, Product } from './types'

const produto = (id: string, name = id) => ({ id, name, brand: '', categoryId: 'mercearia' }) as Product
const preco = (
  productId: string,
  marketId: string,
  price: number,
  clube?: { price: number; name: string; until?: string },
  availability: Price['availability'] = 'IN_STOCK',
) =>
  ({
    productId,
    marketId,
    price,
    availability,
    ...(clube ? { club: { condition: null, until: null, ...clube } } : {}),
  }) as Price

const base: Record<string, Price[]> = {
  wafer: [
    preco('wafer', 'muffato', 2.1, { price: 1.59, name: 'ClubeFato', until: '2026-12-24' }),
    preco('wafer', 'atacadao', 1.89, { price: 1.49, name: 'Meu Atacadão', until: '2026-12-21' }),
  ],
  arroz: [preco('arroz', 'muffato', 20, { price: 10, name: 'ClubeFato', until: '2026-12-22' }), preco('arroz', 'festval', 9)],
  leite: [preco('leite', 'muffato', 5), preco('leite', 'festval', 6)],
  cafe: [preco('cafe', 'muffato', 30, { price: 25, name: 'ClubeFato' }, 'OUT_OF_STOCK'), preco('cafe', 'festval', 28)],
}
const grupos = agruparPorClube(Object.keys(base).map((id) => produto(id)), (id) => base[id])
const fato = grupos[0]

describe('preços separados por clube', () => {
  it('cada clube fica no seu grupo, e o produto de dois clubes entra nos dois', () => {
    expect(grupos.map((g) => [g.slug, g.marketId, g.ofertas.length])).toEqual([
      ['clubefato', 'muffato', 2],
      ['meu-atacadao', 'atacadao', 1],
    ])
  })
  it('produto sem preço de clube ou sem estoque não entra', () => {
    const ids = grupos.flatMap((g) => g.ofertas.map((o) => o.produto.id))
    expect(ids).not.toContain('leite')
    expect(ids).not.toContain('cafe')
  })
  it('avisa quando outro mercado vende por menos', () => {
    const achar = (id: string) => fato.ofertas.find((o) => o.produto.id === id)!
    expect(achar('arroz').maisBarato?.marketId).toBe('festval')
    expect(achar('wafer').maisBarato?.marketId).toBe('atacadao')
    expect(grupos[1].ofertas[0].maisBarato).toBeNull()
  })
  it('ordena por desconto, preço, validade e nome', () => {
    const ids = (ordem: Parameters<typeof ordenarOfertas>[1]) => ordenarOfertas(fato.ofertas, ordem).map((o) => o.produto.id)
    expect(ids('desconto')).toEqual(['arroz', 'wafer'])
    expect(ids('menor')).toEqual(['wafer', 'arroz'])
    expect(ids('vence')).toEqual(['arroz', 'wafer'])
    expect(ids('nome')).toEqual(['arroz', 'wafer'])
  })
  it('sem nenhum clube na base, devolve lista vazia', () => {
    expect(agruparPorClube([produto('leite')], (id) => base[id])).toEqual([])
  })
  it('clube sem oferta no dia aparece na lista dos que faltam, e sai dela quando volta a ter', () => {
    expect(clubesSemOferta(grupos).map((c) => c.nome)).toEqual(['Clubi', 'Clube Riviera', 'Sou Festval'])
    expect(clubesSemOferta([])).toHaveLength(5)
  })
  it('o nome do clube vira endereço', () => {
    expect(slugDoClube('Meu Atacadão')).toBe('meu-atacadao')
    expect(slugDoClube('Clube Riviera')).toBe('clube-riviera')
  })
})
