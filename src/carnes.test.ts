import { describe, expect, it } from 'vitest'
import { casaNoNome, cortesDaBusca, cortesNoModo } from './carnes'
import type { Corte } from './carnes'

const oferta = (precoKg: number, extra = {}) => ({ mercado: 'muffato', nome: 'x', precoKg, ...extra })
const lista: Corte[] = [
  { animal: 'Boi', corte: 'Alcatra', ofertas: [oferta(60), oferta(62, { clubeKg: 55 })] },
  { animal: 'Boi', corte: 'Coxão mole', ofertas: [oferta(50)] },
  { animal: 'Frango', corte: 'Coxa e sobrecoxa', ofertas: [oferta(10)] },
  { animal: 'Porco', corte: 'Pernil', ofertas: [oferta(15)] },
]
const nomes = (busca: string) => cortesDaBusca(busca, lista).map((c) => c.corte)

describe('cortesDaBusca', () => {
  it('acha o corte pelo nome, pelo animal e por "carne"', () => {
    expect(nomes('Alcatra')).toEqual(['Alcatra'])
    expect(nomes('pernil de porco')).toEqual(['Pernil'])
    expect(nomes('carne')).toHaveLength(4)
  })
  it('nao confunde palavra curta com comeco de outra', () => {
    expect(nomes('coxa')).toEqual(['Coxa e sobrecoxa'])
    expect(nomes('leite')).toEqual([])
    expect(nomes('carvão')).toEqual([])
    expect(nomes('')).toEqual([])
  })
})

describe('casaNoNome', () => {
  it('em busca de carne, "alcatra" nao acha "alcatrao"', () => {
    expect(casaNoNome('conhaque de alcatrao', 'alcatra', true)).toBe(false)
    expect(casaNoNome('hamburguer de alcatra', 'alcatra', true)).toBe(true)
  })
  it('fora de carne, continua achando pedaco de palavra', () => {
    expect(casaNoNome('chocolate', 'choco', false)).toBe(true)
  })
})

describe('cortesNoModo', () => {
  it('ordena pelo preco que vale e filtra o clube', () => {
    expect(cortesNoModo(lista, 'todos')[0].ofertas.map((o) => o.precoKg)).toEqual([62, 60])
    expect(cortesNoModo(lista, 'sem-clube')[0].ofertas.map((o) => o.precoKg)).toEqual([60, 62])
    expect(cortesNoModo(lista, 'so-clube').map((c) => c.corte)).toEqual(['Alcatra'])
  })
})
