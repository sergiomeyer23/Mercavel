import { describe, expect, it } from 'vitest'
import { parteDoProduto as parteDoSite } from '../../src/historico'
import {
  PARTES_DO_HISTORICO,
  diaDeBrasilia,
  dividirEmPartes,
  manterProdutos,
  migrarFusoes,
  parteDoProduto,
  podarHistorico,
  registrarColeta,
  somarDias,
  ultimoDia,
} from './historico.mjs'

const preco = (p, m, v, a = 1) => ({ p, m, v, a })

describe('diaDeBrasilia e somarDias', () => {
  it('usa o dia de Cascavel, não o de Greenwich', () => {
    expect(diaDeBrasilia('2026-12-03T01:00:00Z')).toBe('2026-12-02')
    expect(diaDeBrasilia('2026-12-03T11:42:00Z')).toBe('2026-12-03')
  })
  it('soma e subtrai dias atravessando o mês', () => {
    expect(somarDias('2026-12-01', -1)).toBe('2026-11-30')
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('registrarColeta', () => {
  const dia1 = { muffato: '2026-12-01T12:00:00Z', festval: '2026-12-01T12:00:00Z' }
  const dia2 = { muffato: '2026-12-02T12:00:00Z', festval: '2026-12-02T12:00:00Z' }

  it('começa a série com o preço da primeira coleta', () => {
    const h = registrarColeta({}, [preco('arroz', 'muffato', 20), preco('arroz', 'festval', 22)], dia1)
    expect(h).toEqual({ arroz: { muffato: [['2026-12-01', 20]], festval: [['2026-12-01', 22]] } })
  })

  it('só grava quando o preço muda', () => {
    let h = registrarColeta({}, [preco('arroz', 'muffato', 20)], dia1)
    h = registrarColeta(h, [preco('arroz', 'muffato', 20)], dia2)
    expect(h.arroz.muffato).toEqual([['2026-12-01', 20]])
    h = registrarColeta(h, [preco('arroz', 'muffato', 18.5)], { muffato: '2026-12-03T12:00:00Z' })
    expect(h.arroz.muffato).toEqual([
      ['2026-12-01', 20],
      ['2026-12-03', 18.5],
    ])
  })

  it('marca null quando o produto fica sem estoque ou some do mercado coletado', () => {
    let h = registrarColeta({}, [preco('arroz', 'muffato', 20), preco('arroz', 'festval', 22)], dia1)
    h = registrarColeta(h, [preco('arroz', 'muffato', 20, 0)], dia2)
    expect(h.arroz.muffato.at(-1)).toEqual(['2026-12-02', null])
    expect(h.arroz.festval.at(-1)).toEqual(['2026-12-02', null])
  })

  it('não mexe em mercado que não foi coletado nessa rodada', () => {
    let h = registrarColeta({}, [preco('arroz', 'muffato', 20), preco('arroz', 'festval', 22)], dia1)
    h = registrarColeta(h, [preco('arroz', 'muffato', 19)], { muffato: '2026-12-02T12:00:00Z' })
    expect(h.arroz.festval).toEqual([['2026-12-01', 22]])
  })

  it('a segunda coleta do mesmo dia substitui a primeira', () => {
    let h = registrarColeta({}, [preco('arroz', 'muffato', 20)], dia1)
    h = registrarColeta(h, [preco('arroz', 'muffato', 19)], dia2)
    h = registrarColeta(h, [preco('arroz', 'muffato', 20)], { muffato: '2026-12-02T20:00:00Z' })
    expect(h.arroz.muffato).toEqual([['2026-12-01', 20]])
  })

  it('não altera o histórico recebido', () => {
    const antes = registrarColeta({}, [preco('arroz', 'muffato', 20)], dia1)
    const copia = structuredClone(antes)
    registrarColeta(antes, [preco('arroz', 'muffato', 10)], dia2)
    expect(antes).toEqual(copia)
  })
})

describe('podarHistorico', () => {
  it('guarda só a janela e ancora o preço que valia antes dela', () => {
    const h = {
      arroz: {
        muffato: [
          ['2026-10-01', 25],
          ['2026-11-01', 20],
          ['2026-11-20', 19],
        ],
      },
    }
    expect(podarHistorico(h, '2026-12-03', 30)).toEqual({
      arroz: {
        muffato: [
          ['2026-11-04', 20],
          ['2026-11-20', 19],
        ],
      },
    })
  })
  it('descarta séries que só têm null ou terminaram antes da janela', () => {
    const h = {
      velho: { muffato: [['2026-10-01', 25], ['2026-10-05', null]] },
      nulo: { festval: [['2026-12-01', null]] },
    }
    expect(podarHistorico(h, '2026-12-03', 30)).toEqual({})
  })
})

describe('partes do histórico', () => {
  it('sempre gera todas as partes e põe cada produto na parte dele', () => {
    const h = { 'arroz-abc123': { muffato: [['2026-12-01', 1]] }, 'leite-def456': { festval: [['2026-12-01', 2]] } }
    const partes = dividirEmPartes(h)
    expect(Object.keys(partes)).toHaveLength(PARTES_DO_HISTORICO)
    expect(partes[parteDoProduto('arroz-abc123')]['arroz-abc123']).toEqual(h['arroz-abc123'])
    expect(Object.values(partes).reduce((n, p) => n + Object.keys(p).length, 0)).toBe(2)
  })
  it('o site procura o produto na mesma parte em que o script gravou', () => {
    for (const id of ['arroz-tio-joao-5kg-1a2b3c', 'leite-integral-1l-ffffff', 'x', 'café-ção-000000']) {
      expect(parteDoSite(id)).toBe(parteDoProduto(id))
    }
  })
})

describe('migrarFusoes', () => {
  const fusao = { vencedor: 'arroz', perdedores: [{ id: 'arroz-b', ean: '2' }] }
  it('move a série do mercado só do perdedor e mantém a do vencedor no compartilhado', () => {
    const h = {
      arroz: { muffato: [['2026-12-01', 20]] },
      'arroz-b': { irani: [['2026-12-01', 21.9]], muffato: [['2026-12-01', 19]] },
    }
    expect(migrarFusoes(h, [fusao])).toEqual({
      arroz: { muffato: [['2026-12-01', 20]], irani: [['2026-12-01', 21.9]] },
    })
  })
  it('não altera o histórico recebido e ignora perdedor sem série', () => {
    const h = { arroz: { muffato: [['2026-12-01', 20]] } }
    const copia = structuredClone(h)
    expect(migrarFusoes(h, [fusao])).toEqual(h)
    expect(h).toEqual(copia)
  })
})

describe('manterProdutos', () => {
  it('tira quem não está mais na base', () => {
    const h = { a: { muffato: [['2026-12-01', 1]] }, b: { muffato: [['2026-12-01', 2]] } }
    expect(manterProdutos(h, ['b'])).toEqual({ b: { muffato: [['2026-12-01', 2]] } })
  })
})

describe('ultimoDia', () => {
  it('pega a coleta mais recente', () => {
    expect(ultimoDia({ a: '2026-12-01T12:00:00Z', b: '2026-12-03T11:00:00Z' })).toBe('2026-12-03')
    expect(ultimoDia({})).toBeNull()
  })
})
