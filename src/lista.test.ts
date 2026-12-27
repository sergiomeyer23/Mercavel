import { describe, expect, it } from 'vitest'
import { totaisPorMercado } from './lista'

const itens = [
  { productId: 'arroz', qtd: 2 },
  { productId: 'feijao', qtd: 1 },
  { productId: 'cafe', qtd: 1 },
]

const precos: Record<string, Record<string, number>> = {
  completo: { arroz: 20, feijao: 8, cafe: 15 },
  baratoParcial: { arroz: 10, feijao: 5 },
  semNada: {},
}
const precoNoMercado = (productId: string, marketId: string) => precos[marketId]?.[productId]

describe('totaisPorMercado', () => {
  it('mercado completo vem antes do parcial, mesmo com total parcial menor', () => {
    const totais = totaisPorMercado(itens, ['baratoParcial', 'completo', 'semNada'], precoNoMercado)
    expect(totais.map((t) => t.marketId)).toEqual(['completo', 'baratoParcial', 'semNada'])
    expect(totais[0]).toMatchObject({ total: 63, comPreco: 3, totalProdutos: 3, completo: true })
    expect(totais[1]).toMatchObject({ total: 25, comPreco: 2, completo: false })
    expect(totais[2]).toMatchObject({ total: 0, comPreco: 0, completo: false })
  })

  it('entre completos, ordena do mais barato ao mais caro', () => {
    const totais = totaisPorMercado(itens, ['completo', 'outro'], (id, m) =>
      m === 'outro' ? (precos.completo[id] ?? 0) - 1 : precoNoMercado(id, m),
    )
    expect(totais[0].marketId).toBe('outro')
  })
})
