import { describe, expect, it } from 'vitest'
import { menorPrecoPorCombustivel, precosAtuais, ultimaAtualizacao, unidadeDoCombustivel, validarPostos } from './postos'
import type { Posto } from './postos'

const linha = (parcial: Partial<Posto>): Posto => ({
  nome: 'Posto Exemplo',
  bandeira: 'Petrobras',
  endereco: 'Av. Brasil, 1000',
  combustivel: 'GASOLINA COMUM',
  preco: 6.29,
  dataColeta: '2026-12-07',
  ...parcial,
})

describe('validarPostos', () => {
  it('descarta o que não tem forma de preço e aceita o resto', () => {
    expect(validarPostos('nada')).toEqual([])
    expect(validarPostos([{ nome: 'P', combustivel: 'ETANOL', preco: -1, dataColeta: '2026-12-07' }])).toEqual([])
    expect(validarPostos([{ nome: 'P', combustivel: 'ETANOL', preco: 4.5, dataColeta: 'data-ruim' }])).toEqual([])
    expect(validarPostos([linha({})])).toHaveLength(1)
  })

  it('normaliza o combustível pra maiúsculo', () => {
    expect(validarPostos([linha({ combustivel: 'gasolina comum' })])[0].combustivel).toBe('GASOLINA COMUM')
  })
})

describe('precosAtuais', () => {
  it('pega a coleta mais recente por posto+combustível, mesmo que o preço antigo seja menor', () => {
    const base = [
      linha({ preco: 5.99, dataColeta: '2026-12-01' }),
      linha({ preco: 6.29, dataColeta: '2026-12-07' }),
      linha({ combustivel: 'ETANOL', preco: 4.1, dataColeta: '2026-12-07' }),
      linha({ nome: 'Outro Posto', preco: 6.19, dataColeta: '2026-12-06' }),
    ]
    const atuais = precosAtuais(base)
    expect(atuais).toHaveLength(3)
    expect(atuais.find((p) => p.combustivel === 'GASOLINA COMUM' && p.nome === 'Posto Exemplo')?.preco).toBe(6.29)
  })

  it('com array vazio não inventa nada', () => {
    expect(precosAtuais([])).toEqual([])
    expect(menorPrecoPorCombustivel([])).toEqual([])
    expect(ultimaAtualizacao([])).toBeNull()
  })
})

describe('menorPrecoPorCombustivel', () => {
  it('tira o menor só entre os preços vigentes', () => {
    const base = [
      linha({ preco: 5.99, dataColeta: '2026-12-01' }),
      linha({ preco: 6.29, dataColeta: '2026-12-07' }),
      linha({ nome: 'Outro Posto', preco: 6.19, dataColeta: '2026-12-06' }),
    ]
    const menores = menorPrecoPorCombustivel(base)
    expect(menores).toHaveLength(1)
    expect(menores[0].preco).toBe(6.19)
    expect(menores[0].posto).toBe('Outro Posto')
  })
})

describe('unidadeDoCombustivel', () => {
  it('GLP é por botijão de 13 kg, GNV por m³, o resto por litro', () => {
    expect(unidadeDoCombustivel('GLP')).toBe('botijão de 13 kg')
    expect(unidadeDoCombustivel('GNV')).toBe('m³')
    expect(unidadeDoCombustivel('GASOLINA COMUM')).toBe('litro')
    expect(unidadeDoCombustivel('ETANOL')).toBe('litro')
    expect(unidadeDoCombustivel('DIESEL S10')).toBe('litro')
  })
})

describe('ultimaAtualizacao', () => {
  it('é a data da coleta mais recente', () => {
    expect(ultimaAtualizacao([linha({ dataColeta: '2026-12-01' }), linha({ dataColeta: '2026-12-07' })])).toBe('2026-12-07')
  })
})
