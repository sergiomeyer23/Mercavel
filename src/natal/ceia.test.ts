import { describe, expect, it } from 'vitest'
import { mercadosDoServidor, precosDoServidor, produtoNoServidor } from '../servidor'
import { agruparPorProduto } from '../calculos'
import type { Price } from '../types'
import { ITENS_DA_CEIA, montarCeia } from './ceia'

const nomes = Object.fromEntries(mercadosDoServidor.map((m) => [m.id, m.shortName]))
const [a, b] = ITENS_DA_CEIA
const preco = (
  productId: string,
  marketId: string,
  price: number,
  availability: Price['availability'] = 'IN_STOCK',
) => ({ productId, marketId, price, availability }) as Price

describe('ceia', () => {
  it('soma o menor e o maior preço de cada item e ignora o que está sem estoque', () => {
    const base: Record<string, Price[]> = {
      [a.id]: [
        preco(a.id, 'festval', 10.1),
        preco(a.id, 'irani', 12.2),
        preco(a.id, 'puppo', 1, 'OUT_OF_STOCK'),
      ],
      [b.id]: [preco(b.id, 'festval', 5), preco(b.id, 'irani', 5.2)],
    }
    const ceia = montarCeia(
      () => undefined,
      (id) => base[id],
      nomes,
    )!
    expect(ceia.itens.map((i) => [i.menor, i.mercadoMenor, i.maior, i.mercadoMaior])).toEqual([
      [10.1, 'Festval', 12.2, 'Irani'],
      [5, 'Festval', 5.2, 'Irani'],
    ])
    expect(ceia.menorTotal).toBe(15.1)
    expect(ceia.maiorTotal).toBe(17.4)
  })

  it('item com um mercado só não entra; sem nenhum item, não há ceia', () => {
    expect(
      montarCeia(
        () => undefined,
        (id) => [preco(id, 'festval', 3)],
        nomes,
      ),
    ).toBeNull()
  })

  // Recurso sazonal desativado fora do período de Natal (ceia: null em src/servidor-portal.ts).
  // Reativar e atualizar os IDs de ITENS_DA_CEIA em 2027-11-15 antes da ação de Natal.
  it.skip('todo item da lista existe na base real (revisar em 2027-11-15)', () => {
    const porProduto = agruparPorProduto(precosDoServidor)
    for (const item of ITENS_DA_CEIA) expect(produtoNoServidor(item.id)?.id, item.id).toBe(item.id)
    expect(montarCeia(produtoNoServidor, (id) => porProduto.get(id), nomes)!.itens.length).toBeGreaterThan(0)
  })
})
