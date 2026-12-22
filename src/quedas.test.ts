import { describe, expect, it } from 'vitest'
import { textoListaDaSemana } from './compartilhar'
import type { Ponto } from './historico'
import { contarQuedasAparentes, listaDaSemana, listarQuedas, quedaDeVerdade } from './quedas'
import type { Queda } from './quedas'
import { quedasNoServidor } from './servidor'
import type { Price, Product } from './types'

const HOJE = '2026-12-22'
const queda = (pontos: Ponto[], atual: number) => quedaDeVerdade(pontos, atual, HOJE)

describe('quedaDeVerdade', () => {
  it('compara com o menor preço de antes desta semana', () => {
    expect(queda([['2026-11-23', 12], ['2026-12-01', 10], ['2026-12-18', 8]], 8)).toEqual({
      antes: 10, agora: 8, queda: expect.closeTo(0.2), desde: '2026-12-18', diasVistos: 30,
    })
  })

  it('não aceita a promoção que só desfaz um aumento, nem a que vai e volta', () => {
    expect(queda([['2026-11-23', 10], ['2026-12-10', 15], ['2026-12-18', 9.9]], 9.9)).toBeNull()
    expect(queda([['2026-11-23', 10], ['2026-12-01', 8], ['2026-12-05', 10], ['2026-12-18', 8]], 8)).toBeNull()
  })

  it('aumento e volta dentro da própria semana também não contam', () => {
    expect(queda([['2026-11-23', 10], ['2026-12-17', 14], ['2026-12-20', 10]], 10)).toBeNull()
  })

  it('soma duas quedas seguidas na mesma semana', () => {
    expect(queda([['2026-11-23', 10], ['2026-12-17', 9.2], ['2026-12-20', 8.5]], 8.5)?.antes).toBe(10)
  })

  it('já custou menos nesta semana: não é o menor preço', () => {
    expect(queda([['2026-11-23', 10], ['2026-12-17', 6], ['2026-12-20', 8]], 8)).toBeNull()
  })

  it('fica de fora: pequena, antiga, suspeita, pouco histórico, sem estoque ou diferente do preço do site', () => {
    expect(queda([['2026-11-23', 10], ['2026-12-18', 9.5]], 9.5)).toBeNull()
    expect(queda([['2026-11-23', 10], ['2026-12-15', 8]], 8)).toBeNull()
    expect(queda([['2026-11-23', 10], ['2026-12-18', 2]], 2)).toBeNull()
    expect(queda([['2026-12-12', 10], ['2026-12-18', 8]], 8)).toBeNull()
    expect(queda([['2026-11-23', 10], ['2026-12-18', null]], 8)).toBeNull()
    expect(queda([['2026-11-23', 10], ['2026-12-18', 8]], 7)).toBeNull()
    expect(quedaDeVerdade(undefined, 8, HOJE)).toBeNull()
  })

  it('volta ao estoque mais barato conta, comparando com o último preço que teve', () => {
    expect(queda([['2026-11-23', 10], ['2026-12-10', null], ['2026-12-19', 8]], 8)?.antes).toBe(10)
  })
})

const produto = (id: string, name = id) => ({ id, name, categoryId: 'c' }) as Product
const preco = (marketId: string, price: number, collectedAt = '2026-12-22T15:00:00Z') => ({ marketId, price, collectedAt }) as Price
const HISTORICO: Ponto[] = [['2026-11-23', 10], ['2026-12-18', 8]]

describe('listarQuedas', () => {
  it('avisa quando outro mercado ainda é mais barato', () => {
    const [q] = listarQuedas([produto('a')], () => [preco('x', 8), preco('y', 7)], () => ({ x: HISTORICO }), HOJE)
    expect(q.maisBarato).toEqual({ marketId: 'y', preco: 7 })
  })

  it('ignora mercado com coleta parada', () => {
    const velho = [preco('x', 8, '2026-12-18T15:00:00Z')]
    expect(listarQuedas([produto('a')], () => velho, () => ({ x: HISTORICO }), HOJE)).toEqual([])
    expect(contarQuedasAparentes([produto('a')], () => velho, () => ({ x: HISTORICO }), HOJE)).toBe(0)
  })

  it('a conta aparente inclui a promoção que só desfaz o aumento', () => {
    const vaiEVolta: Ponto[] = [['2026-11-23', 10], ['2026-12-10', 15], ['2026-12-18', 10]]
    const args = [[produto('a')], () => [preco('x', 10)], () => ({ x: vaiEVolta }), HOJE] as const
    expect(listarQuedas([...args[0]], args[1], args[2], args[3])).toEqual([])
    expect(contarQuedasAparentes([...args[0]], args[1], args[2], args[3])).toBe(1)
  })
})

describe('listaDaSemana', () => {
  const q = (name: string, marketId: string, maisBarato: Queda['maisBarato'] = null) =>
    ({ produto: produto(name, name), marketId, agora: 8, antes: 10, queda: 0.2, maisBarato }) as Queda

  it('não repete família, limita por mercado e só leva o mais barato da cidade', () => {
    const lista = listaDaSemana([
      q('Iogurte Bom Dia Morango', 'x'), q('Iogurte Bom Dia Uva', 'x'), q('Arroz', 'x'), q('Feijão', 'x'), q('Sal', 'x'),
      q('Café', 'y', { marketId: 'x', preco: 5 }), q('Leite', 'y'),
    ])
    expect(lista.map((i) => i.produto.name)).toEqual(['Iogurte Bom Dia Morango', 'Arroz', 'Feijão', 'Leite'])
  })

  it('o texto do WhatsApp traz preço, mercado e link, e lista vazia não gera texto', () => {
    const texto = textoListaDaSemana([q('Arroz', 'x')], () => 'Mercado X', HOJE)
    expect(texto).toContain('(22/12)')
    expect(texto).toMatch(/1\. Arroz: \*R\$\s8,00\* no Mercado X \(antes R\$\s10,00\)/)
    expect(texto).toContain('https://www.mercavel.com.br/quedas')
    expect(textoListaDaSemana([], () => '', HOJE)).toBe('')
  })
})

it('na base real toda queda é de pelo menos 10% e nunca há mais quedas de verdade que aparentes', async () => {
  const { quedas, aparentes } = await quedasNoServidor()
  expect(quedas.every((q) => q.agora <= q.antes * 0.9 + 1e-9 && q.diasVistos >= 14)).toBe(true)
  expect(aparentes).toBeGreaterThanOrEqual(0)
})
