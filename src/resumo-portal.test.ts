import { describe, expect, it } from 'vitest'
import { montarResumoPortal } from './resumo-portal'
import type { Posto } from './postos'
import type { ResumoHome } from './resumo-home'

const home = { mercadosComPrecos: ['a', 'b', 'c'], totalProdutos: 4089 } as ResumoHome
const posto = (p: Partial<Posto>): Posto => ({
  nome: 'P1',
  bandeira: '',
  endereco: 'Rua A, 1',
  combustivel: 'GASOLINA COMUM',
  preco: 6.2,
  dataColeta: '2026-12-01',
  ...p,
})

describe('montarResumoPortal', () => {
  it('resume as três verticais', () => {
    const r = montarResumoPortal(
      home,
      [posto({}), posto({ nome: 'P2', preco: 6.1 }), posto({ combustivel: 'ETANOL', preco: 4 })],
      { total: 74070, porFarmacia: [{ farmacia: 'a', total: 1 }, { farmacia: 'b', total: 2 }], ultimaAtualizacao: null },
    )
    expect(r.mercavel).toEqual({ produtos: 4089, mercados: 3 })
    expect(r.bombavel).toEqual({ postos: 2, gasolina: { preco: 6.1, posto: 'P2' } })
    expect(r.medivel).toEqual({ precos: 74070, farmacias: 2 })
  })

  it('sem preço de gasolina, não inventa', () => {
    const r = montarResumoPortal(home, [], { total: 0, porFarmacia: [], ultimaAtualizacao: null })
    expect(r.bombavel).toEqual({ postos: 0, gasolina: null })
  })
})
