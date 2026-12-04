import { describe, expect, it } from 'vitest'
import { alertaDeMargem, faixaDeCustoConcorrente, margemLiquida, posicionamento, precoSugerido } from './precificacao'

// valores inventados só pro teste (não são preços da base)

describe('precoSugerido (markup divisor)', () => {
  it('custo 6,00 com 8% impostos, 15% despesas e 10% lucro dá 8,96 e decompõe certo', () => {
    const r = precoSugerido(6, { impostos: 0.08, despesas: 0.15, lucro: 0.1 })
    expect(r).toEqual({ preco: 8.96, custo: 6, impostos: 0.72, despesas: 1.34, lucro: 0.9 })
    expect(r.custo + r.impostos + r.despesas + r.lucro).toBeCloseTo(r.preco, 10)
  })

  it('sem impostos, despesas e lucro o preço é o custo', () => {
    expect(precoSugerido(10, { impostos: 0, despesas: 0, lucro: 0 }).preco).toBe(10)
  })

  it('recusa entradas impossíveis', () => {
    expect(() => precoSugerido(0, { impostos: 0.1, despesas: 0.1, lucro: 0.1 })).toThrow()
    expect(() => precoSugerido(5, { impostos: -0.1, despesas: 0, lucro: 0 })).toThrow()
    expect(() => precoSugerido(5, { impostos: 0.5, despesas: 0.3, lucro: 0.2 })).toThrow()
  })
})

describe('alertaDeMargem', () => {
  it('avisa quando o preço de venda está abaixo do custo', () => {
    expect(alertaDeMargem(5.5, 6, 0.08, 0.15, 0.05)).toBe('abaixo_do_custo')
  })

  it('avisa quando a margem líquida fica abaixo do mínimo', () => {
    // 8,00: sobra 8 - 6 - 0,64 - 1,20 = 0,16 (2%)
    expect(margemLiquida(8, 6, 0.08, 0.15)).toBeCloseTo(0.02, 10)
    expect(alertaDeMargem(8, 6, 0.08, 0.15, 0.05)).toBe('margem_baixa')
  })

  it('não avisa no preço sugerido com margem acima do mínimo', () => {
    expect(alertaDeMargem(8.96, 6, 0.08, 0.15, 0.05)).toBeNull()
  })
})

describe('posicionamento', () => {
  it('compara com a média e o menor preço da região', () => {
    expect(posicionamento(8.96, [9, 10, 11])).toEqual({ media: 10, menor: 9, posicao: 'abaixo', diferenca: -1.04 })
    expect(posicionamento(12, [9, 10, 11])?.posicao).toBe('acima')
    expect(posicionamento(10, [9, 10, 11])?.posicao).toBe('na_media')
  })

  it('sem preços na região não compara', () => {
    expect(posicionamento(10, [])).toBeNull()
  })
})

describe('faixaDeCustoConcorrente', () => {
  const premissas = {
    impostos: { min: 0.05, max: 0.1 },
    despesas: { min: 0.1, max: 0.15 },
    margem: { min: 0.05, max: 0.1 },
  }

  it('devolve uma faixa, não um número exato', () => {
    // 10 * (1 - 0,35) = 6,50 e 10 * (1 - 0,20) = 8,00
    expect(faixaDeCustoConcorrente(10, premissas)).toEqual({ min: 6.5, max: 8 })
  })

  it('premissas fixas viram faixa de largura zero', () => {
    const fixas = { impostos: { min: 0.1, max: 0.1 }, despesas: { min: 0.1, max: 0.1 }, margem: { min: 0.1, max: 0.1 } }
    expect(faixaDeCustoConcorrente(10, fixas)).toEqual({ min: 7, max: 7 })
  })

  it('recusa premissas inválidas', () => {
    expect(() => faixaDeCustoConcorrente(0, premissas)).toThrow()
    expect(() => faixaDeCustoConcorrente(10, { ...premissas, margem: { min: 0.2, max: 0.1 } })).toThrow()
    expect(() => faixaDeCustoConcorrente(10, { ...premissas, margem: { min: 0.5, max: 0.8 } })).toThrow()
  })
})
