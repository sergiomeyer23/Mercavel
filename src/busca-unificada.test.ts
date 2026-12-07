import { describe, expect, it } from 'vitest'
import { buscarCombustiveis, maisBaratoDeCadaCombustivel, vistaDaBusca } from './busca-unificada'
import type { Posto } from './postos'

const linha = (parcial: Partial<Posto>): Posto => ({
  nome: 'AUTO POSTO MUFFATO LTDA',
  bandeira: 'BRANCA',
  endereco: 'AVENIDA BRASIL, 100',
  bairro: 'CENTRO',
  combustivel: 'GASOLINA COMUM',
  preco: 6.17,
  dataColeta: '2026-12-01',
  ...parcial,
})

const base = [
  linha({}),
  linha({ nome: 'POSTO DAS AMERICAS LTDA', bandeira: 'RAIZEN', bairro: 'COQUEIRAL', preco: 6.4 }),
  linha({ combustivel: 'ETANOL', preco: 3.99 }),
  linha({ combustivel: 'GLP', preco: 100 }),
]

describe('buscarCombustiveis', () => {
  it('acha pelo combustível, do mais barato pro mais caro', () => {
    const r = buscarCombustiveis(base, 'gasolina')
    expect(r.map((p) => p.preco)).toEqual([6.17, 6.4])
  })

  it('entende os apelidos: álcool é etanol e botijão é GLP', () => {
    expect(buscarCombustiveis(base, 'álcool').map((p) => p.combustivel)).toEqual(['ETANOL'])
    expect(buscarCombustiveis(base, 'botijão').map((p) => p.combustivel)).toEqual(['GLP'])
  })

  it('acha pelo nome, bandeira ou bairro do posto, sem acento', () => {
    expect(buscarCombustiveis(base, 'muffato')).toHaveLength(3)
    expect(buscarCombustiveis(base, 'raizen')).toHaveLength(1)
    expect(buscarCombustiveis(base, 'coqueiral')).toHaveLength(1)
  })

  it('exige todas as palavras, e termo vazio ou de supermercado não acha nada', () => {
    expect(buscarCombustiveis(base, 'gasolina raizen')).toHaveLength(1)
    expect(buscarCombustiveis(base, 'gasolina etanol')).toHaveLength(0)
    expect(buscarCombustiveis(base, '   ')).toEqual([])
    expect(buscarCombustiveis(base, 'arroz')).toEqual([])
  })

  it('usa só o preço vigente de cada posto, não o antigo', () => {
    const comAntigo = [...base, linha({ preco: 5.0, dataColeta: '2026-11-01' })]
    expect(buscarCombustiveis(comAntigo, 'gasolina').map((p) => p.preco)).toEqual([6.17, 6.4])
  })
})

describe('maisBaratoDeCadaCombustivel', () => {
  it('fica com um por combustível', () => {
    const r = maisBaratoDeCadaCombustivel(buscarCombustiveis(base, 'muffato'))
    expect(r.map((p) => [p.combustivel, p.preco])).toEqual([
      ['ETANOL', 3.99],
      ['GASOLINA COMUM', 6.17],
      ['GLP', 100],
    ])
  })
})

describe('vistaDaBusca', () => {
  it('sem termo só o supermercado faz sentido', () => {
    expect(vistaDaBusca('', 'bombavel')).toBe('mercavel')
    expect(vistaDaBusca('  ', null)).toBe('mercavel')
  })

  it('com termo usa a da URL, e "todas" quando não vale', () => {
    expect(vistaDaBusca('arroz', 'medivel')).toBe('medivel')
    expect(vistaDaBusca('arroz', null)).toBe('todas')
    expect(vistaDaBusca('arroz', 'qualquer')).toBe('todas')
  })
})
