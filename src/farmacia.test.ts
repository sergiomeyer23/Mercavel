import { describe, expect, it } from 'vitest'
import { buscarPrecos, farmaciasComPrecos, resumoPrecos, slugParaIdFarmacia, ultimaAtualizacao, validarPrecosFarmacia } from './farmacia'
import type { PrecoFarmacia } from './farmacia'

const linha = (parcial: Partial<PrecoFarmacia>): PrecoFarmacia => ({
  ean: '7891234567890',
  nome: 'Dipirona 500mg 20 comprimidos',
  marca: 'Genérico',
  farmacia: 'Estrela',
  preco: 12.9,
  dataColeta: '2026-12-07',
  ...parcial,
})

describe('validarPrecosFarmacia', () => {
  it('descarta o que não tem forma de preço e aceita o resto', () => {
    expect(validarPrecosFarmacia('nada')).toEqual([])
    expect(validarPrecosFarmacia([linha({ preco: 0 })])).toEqual([])
    expect(validarPrecosFarmacia([linha({ dataColeta: 'data-ruim' })])).toEqual([])
    expect(validarPrecosFarmacia([linha({})])).toHaveLength(1)
  })

  it('com array vazio não inventa nada', () => {
    expect(validarPrecosFarmacia([])).toEqual([])
    expect(farmaciasComPrecos([])).toEqual([])
    expect(ultimaAtualizacao([])).toBeNull()
  })
})

describe('farmaciasComPrecos', () => {
  it('só lista as farmácias que têm preço no JSON', () => {
    expect(farmaciasComPrecos([linha({}), linha({ farmacia: 'Nissei' }), linha({ farmacia: 'Estrela' })])).toEqual([
      'Estrela',
      'Nissei',
    ])
  })
})

describe('slugParaIdFarmacia', () => {
  it('vira id que o trigger do banco aceita, com prefixo farma-', () => {
    expect(slugParaIdFarmacia('Dipirona 500mg 20cp')).toBe('farma-dipirona-500mg-20cp')
    expect(slugParaIdFarmacia('São João')).toBe('farma-sao-joao')
    expect(slugParaIdFarmacia('  ')).toBe('farma-sem-nome')
    for (const id of [slugParaIdFarmacia('Dipirona 500mg'), slugParaIdFarmacia('São João')]) {
      expect(id).toMatch(/^[a-z0-9][a-z0-9-]{0,99}$/)
    }
  })
})

describe('buscarPrecos', () => {
  const base = [
    linha({ nome: 'Dipirona 500mg', farmacia: 'Estrela', preco: 12.9 }),
    linha({ nome: 'Dipirona 1g', farmacia: 'São João', preco: 6.99 }),
    linha({ nome: 'Paracetamol 750mg', farmacia: 'Estrela', preco: 8.5 }),
  ]

  it('filtra por termo (sem acento) e por farmácia', () => {
    expect(buscarPrecos(base, { termo: 'dipirona' }).total).toBe(2)
    expect(buscarPrecos(base, { termo: 'dipirona', farmacia: 'Estrela' }).total).toBe(1)
    expect(buscarPrecos(base, { termo: 'sao joao' }).total).toBe(1)
    expect(buscarPrecos(base, { termo: 'nada aqui' }).total).toBe(0)
  })

  it('pagina sem repetir nem embaralhar: a ordem é fixa', () => {
    const p1 = buscarPrecos(base, { porPagina: 2, pagina: 1 })
    const p2 = buscarPrecos(base, { porPagina: 2, pagina: 2 })
    expect(p1.itens.map((p) => p.nome)).toEqual(['Dipirona 1g', 'Dipirona 500mg'])
    expect(p2.itens.map((p) => p.nome)).toEqual(['Paracetamol 750mg'])
    expect(p1.totalPaginas).toBe(2)
  })

  it('limita a página a no máximo 50 itens e no mínimo 1', () => {
    expect(buscarPrecos(base, { porPagina: 500 }).porPagina).toBe(50)
    expect(buscarPrecos(base, { porPagina: 0 }).porPagina).toBe(20)
    expect(buscarPrecos(base, { pagina: 99 }).pagina).toBe(1)
  })
})

describe('resumoPrecos', () => {
  it('total, quantos preços por farmácia e última coleta', () => {
    const resumo = resumoPrecos([
      linha({}),
      linha({ farmacia: 'Nissei' }),
      linha({ farmacia: 'Estrela', dataColeta: '2026-12-01' }),
    ])
    expect(resumo.total).toBe(3)
    expect(resumo.porFarmacia).toEqual([
      { farmacia: 'Estrela', total: 2 },
      { farmacia: 'Nissei', total: 1 },
    ])
    expect(resumo.ultimaAtualizacao).toBe('2026-12-07')
  })
})

describe('ultimaAtualizacao', () => {
  it('é a data da coleta mais recente', () => {
    expect(ultimaAtualizacao([linha({ dataColeta: '2026-12-01' }), linha({ dataColeta: '2026-12-07' })])).toBe('2026-12-07')
  })
})
