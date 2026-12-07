import { describe, expect, it } from 'vitest'
import { PAGINAS_COMBUSTIVEL, dadosDaPagina, metadadosDaPagina } from './paginas-combustivel'
import type { Posto } from './postos'

const posto = (nome: string, combustivel: string, preco: number, dataColeta = '2026-12-01'): Posto => ({
  nome,
  bandeira: 'IPIRANGA',
  endereco: `RUA ${nome}, 1`,
  combustivel,
  preco,
  dataColeta,
})
const gasolina = PAGINAS_COMBUSTIVEL[0]

describe('dadosDaPagina', () => {
  it('ordena do mais barato, usa só o preço vigente e calcula a média', () => {
    const d = dadosDaPagina(
      [
        posto('A', 'GASOLINA COMUM', 6.5, '2026-11-20'),
        posto('A', 'GASOLINA COMUM', 6.1, '2026-12-01'),
        posto('B', 'GASOLINA COMUM', 6.3),
        posto('C', 'ETANOL', 4),
      ],
      gasolina,
    )
    expect(d?.total).toBe(2)
    expect(d?.ranking.map((l) => [l.nome, l.preco])).toEqual([['A', 6.1], ['B', 6.3]])
    expect(d).toMatchObject({ media: 6.2, abaixoDaMedia: 0.1, unidade: 'litro', ultimaColeta: '2026-12-01' })
  })

  it('sem preço do combustível não há página', () => {
    expect(dadosDaPagina([posto('A', 'ETANOL', 4)], gasolina)).toBeNull()
  })

  it('um posto só: sem comparação com a média', () => {
    const d = dadosDaPagina([posto('A', 'GASOLINA COMUM', 6.1)], gasolina)
    expect(d?.abaixoDaMedia).toBe(0)
    expect(metadadosDaPagina(d!).description).not.toContain('abaixo da média')
  })
})

describe('metadadosDaPagina', () => {
  it('traz o preço real, o posto e a data da pesquisa', () => {
    const d = dadosDaPagina([posto('Posto Sol', 'GASOLINA COMUM', 6.17), posto('B', 'GASOLINA COMUM', 6.73)], gasolina)!
    const m = metadadosDaPagina(d)
    expect(m.title).toContain('Gasolina mais barata em Cascavel')
    expect(m.title).toContain('6,17')
    expect(m.description).toContain('Posto Sol')
    expect(m.description).toContain('01/12/2026')
  })

  it('gás de cozinha: botijão e revendedores', () => {
    const gas = PAGINAS_COMBUSTIVEL.find((p) => p.slug === 'gas-de-cozinha-cascavel')!
    const d = dadosDaPagina([posto('G1', 'GLP', 100), posto('G2', 'GLP', 120)], gas)!
    expect(d.unidade).toBe('botijão de 13 kg')
    expect(metadadosDaPagina(d).description).toContain('revendedores')
  })
})
