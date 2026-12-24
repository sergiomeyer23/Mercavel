import { describe, expect, it } from 'vitest'
import { agruparPorCategoria, limparPeguei, somaDoCarrinho, totaisPorMercado } from './lista'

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

describe('somaDoCarrinho', () => {
  it('soma só os marcados, pelo menor preço, e conta marcado sem preço à parte', () => {
    const menor = (id: string) => ({ arroz: 10, feijao: 5 })[id as 'arroz' | 'feijao']
    expect(somaDoCarrinho(itens, new Set(['arroz', 'cafe']), menor)).toEqual({
      total: 20,
      marcados: 2,
      marcadosSemPreco: 1,
    })
  })
})

describe('agruparPorCategoria', () => {
  it('agrupa mantendo a ordem e joga sem categoria pra Outros, por último', () => {
    const grupos = agruparPorCategoria(itens, (id) => ({ arroz: 'Mercearia', cafe: 'Bebidas' })[id as 'arroz' | 'cafe'])
    expect(grupos.map((g) => g.categoria)).toEqual(['Mercearia', 'Bebidas', 'Outros'])
    expect(grupos[2].itens.map((i) => i.productId)).toEqual(['feijao'])
  })
})

describe('limparPeguei', () => {
  it('aceita só ids de texto, sem repetidos', () => {
    expect(limparPeguei(['a', 'a', 1, '', null, 'b'])).toEqual(['a', 'b'])
    expect(limparPeguei('a')).toEqual([])
  })
})
