import { describe, expect, it } from 'vitest'
import { adicionarSalvo, LIMITE_SALVOS_GRATIS, validarSalvos } from './precificacao-pagina'
import type { CalculoSalvo } from './precificacao-pagina'

const salvo = (id: string): CalculoSalvo => ({
  id,
  nome: 'Arroz 5kg',
  custo: 6,
  impostos: 0.08,
  despesas: 0.15,
  lucro: 0.1,
  preco: 8.96,
  criadoEm: '2026-12-06T10:00:00.000Z',
})

describe('validarSalvos', () => {
  it('só passa o que tem a forma de um cálculo salvo', () => {
    expect(validarSalvos([salvo('1'), { id: '2' }, 'lixo', null])).toEqual([salvo('1')])
    expect(validarSalvos('nada')).toEqual([])
    expect(validarSalvos(null)).toEqual([])
  })
})

describe('adicionarSalvo', () => {
  it('coloca o mais recente primeiro', () => {
    const { lista, limiteAtingido } = adicionarSalvo([salvo('1')], salvo('2'))
    expect(limiteAtingido).toBe(false)
    expect(lista.map((s) => s.id)).toEqual(['2', '1'])
  })

  it('não adiciona além do limite do plano gratuito', () => {
    const cheia = Array.from({ length: LIMITE_SALVOS_GRATIS }, (_, i) => salvo(String(i)))
    const { lista, limiteAtingido } = adicionarSalvo(cheia, salvo('novo'))
    expect(limiteAtingido).toBe(true)
    expect(lista).toEqual(cheia)
  })
})
