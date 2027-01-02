import { describe, expect, it } from 'vitest'
import {
  atualizadoEm,
  comparativoDeRemedio,
  economiaEntreMercados,
  formatarAtualizacao,
  maioresDiferencasDoPortal,
  montarResumoPortal,
  radarDoPortal,
  serieDaGasolina,
} from './resumo-portal'
import type { PrecoFarmacia } from './farmacia'
import type { Posto } from './postos'
import type { ResumoHome } from './resumo-home'
import type { Price, Product } from './types'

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
    expect(r.mercavel).toEqual({ produtos: 4089, mercados: 3, nomes: ['a', 'b', 'c'] })
    expect(r.estabelecimentos).toBe(3 + 2 + 2) // mercados + postos + redes de farmácia
    expect(r.bombavel).toEqual({ postos: 2, gasolina: { preco: 6.1, posto: 'P2', coleta: expect.stringMatching(/^\d\d\/\d\d$/) } })
    expect(r.medivel).toEqual({ precos: 74070, farmacias: 2 })
  })

  it('troca o id do mercado pelo nome, quando o nome é informado', () => {
    const r = montarResumoPortal(home, [], { total: 0, porFarmacia: [], ultimaAtualizacao: null }, { a: 'Muffato', b: 'Festval' })
    expect(r.mercavel.nomes).toEqual(['Muffato', 'Festval', 'c'])
  })

  it('sem preço de gasolina, não inventa', () => {
    const r = montarResumoPortal(home, [], { total: 0, porFarmacia: [], ultimaAtualizacao: null })
    expect(r.bombavel).toEqual({ postos: 0, gasolina: null })
  })
})

// ---------------------------------------------------------------------------
// radar da home
// ---------------------------------------------------------------------------

const preco = (p: Partial<Price>): Price => ({
  id: 'x',
  productId: 'p1',
  marketId: 'a',
  price: 10,
  priceType: 'ONLINE',
  collectedAt: '2026-12-08T10:00:00Z',
  source: '',
  sourceUrl: null,
  availability: 'IN_STOCK',
  marketOriginalCategory: null,
  marketEan: null,
  marketProductName: null,
  marketBrand: null,
  ...p,
})

describe('economiaEntreMercados', () => {
  it('média, entre os produtos em 2+ mercados, da diferença do mais caro pro mais barato', () => {
    const r = economiaEntreMercados([
      preco({ productId: 'p1', marketId: 'a', price: 10 }),
      preco({ productId: 'p1', marketId: 'b', price: 8 }), // 20%
      preco({ productId: 'p2', marketId: 'a', price: 10 }),
      preco({ productId: 'p2', marketId: 'b', price: 5 }), // 50%
    ])
    expect(r).toEqual({ percentual: 35, produtos: 2 })
  })

  it('ignora produto de um mercado só e preço sem estoque', () => {
    const r = economiaEntreMercados([
      preco({ productId: 'p1', marketId: 'a', price: 10 }),
      preco({ productId: 'p1', marketId: 'b', price: 2, availability: 'OUT_OF_STOCK' }),
      preco({ productId: 'p2', marketId: 'a', price: 10 }),
      preco({ productId: 'p2', marketId: 'b', price: 9 }),
    ])
    expect(r).toEqual({ percentual: 10, produtos: 1 })
  })

  it('sem nada comparável devolve null, não 0%', () => {
    expect(economiaEntreMercados([preco({})])).toBeNull()
    expect(economiaEntreMercados([])).toBeNull()
  })
})

const farm = (p: Partial<PrecoFarmacia>): PrecoFarmacia => ({
  ean: '1',
  nome: 'Dipirona 500mg 10 comprimidos',
  marca: '',
  farmacia: 'A',
  preco: 6,
  dataColeta: '2026-12-07',
  ...p,
})

describe('comparativoDeRemedio', () => {
  it('pega o menor preço, a média e a farmácia mais barata', () => {
    const r = comparativoDeRemedio([farm({ farmacia: 'São João', preco: 5.79 }), farm({ farmacia: 'Pague Menos', preco: 6.19 })])
    expect(r).toEqual({ nome: 'Dipirona 500mg 10 comprimidos', preco: 5.79, media: 5.99, farmacia: 'São João', farmacias: 2 })
  })

  it('cada farmácia vale pela coleta mais recente', () => {
    const r = comparativoDeRemedio([
      farm({ farmacia: 'A', preco: 3, dataColeta: '2026-11-01' }),
      farm({ farmacia: 'A', preco: 7, dataColeta: '2026-12-07' }),
      farm({ farmacia: 'B', preco: 8 }),
    ])
    expect(r).toMatchObject({ preco: 7, farmacia: 'A', media: 7.5 })
  })

  it('exige o mesmo produto (código de barras) em 2+ farmácias; sem isso, null', () => {
    expect(comparativoDeRemedio([farm({ ean: '1', farmacia: 'A' }), farm({ ean: '2', farmacia: 'B' })])).toBeNull()
  })

  it('prefere o padrão mais específico (500 mg) quando ele existe', () => {
    const r = comparativoDeRemedio([
      farm({ ean: '9', nome: 'Dipirona 1g', farmacia: 'A' }),
      farm({ ean: '9', nome: 'Dipirona 1g', farmacia: 'B' }),
      farm({ ean: '5', nome: 'Dipirona 500mg', farmacia: 'A' }),
      farm({ ean: '5', nome: 'Dipirona 500mg', farmacia: 'B' }),
    ])
    expect(r?.nome).toBe('Dipirona 500mg')
  })
})

describe('serieDaGasolina', () => {
  const postosDoDia = (dia: string, qtd: number, valor: number): Posto[] =>
    Array.from({ length: qtd }, (_, i) => posto({ nome: `P${dia}-${i}`, endereco: `R ${i}`, preco: valor, dataColeta: dia }))

  it('uma média por coleta, da mais antiga à mais nova, sem coleta com poucos postos', () => {
    const base = [
      ...postosDoDia('2026-11-20', 6, 6.4),
      ...postosDoDia('2026-11-09', 2, 9), // poucos postos: fora
      ...postosDoDia('2026-11-25', 5, 6.5),
      ...postosDoDia('2026-12-01', 8, 6.6),
    ]
    expect(serieDaGasolina(base)).toEqual([6.4, 6.5, 6.6])
  })

  it('com menos de 3 coletas válidas não há série', () => {
    expect(serieDaGasolina([...postosDoDia('2026-11-20', 6, 6.4), ...postosDoDia('2026-11-25', 6, 6.5)])).toEqual([])
  })

  it('só conta gasolina comum', () => {
    expect(serieDaGasolina(postosDoDia('2026-11-20', 6, 4).map((p) => ({ ...p, combustivel: 'ETANOL' })))).toEqual([])
  })
})

describe('atualizadoEm e formatarAtualizacao', () => {
  it('pega a coleta mais recente entre mercados, postos e farmácias', () => {
    const r = atualizadoEm({ a: '2026-12-07T22:57:50.398Z', b: '2026-12-08T19:49:47.986Z' }, [posto({ dataColeta: '2026-12-08' })], '2026-12-07')
    expect(r).toBe('2026-12-08T19:49:47.986Z')
  })

  it('sem nada, null', () => {
    expect(atualizadoEm({}, [], null)).toBeNull()
  })

  it('mostra dia e hora em horário de Brasília, ou só o dia quando a coleta não tem hora', () => {
    expect(formatarAtualizacao('2026-12-08T19:49:47.986Z')).toBe('08/12 às 16:49')
    expect(formatarAtualizacao('2026-12-01')).toBe('01/12')
  })
})

describe('radarDoPortal', () => {
  it('junta economia, gasolina, remédio e série; o que falta vira null', () => {
    const r = radarDoPortal([], [posto({ nome: 'P1', preco: 6.1 }), posto({ nome: 'P2', preco: 6.3 })], [])
    expect(r.economia).toBeNull()
    expect(r.remedio).toBeNull()
    expect(r.gasolina).toEqual({ preco: 6.1, media: 6.2, posto: 'P1', postos: 2, coleta: '01/12', velha: true })
    expect(r.serieGasolina).toEqual([])
  })
})

describe('maioresDiferencasDoPortal', () => {
  const prod = (id: string, name: string): Product => ({
    id,
    name,
    brand: '',
    categoryId: 'cat-1',
    subcategory: null,
    quantity: 1,
    unit: 'un',
    quantityUnit: 'un',
    imageUrl: null,
    ean: null,
  })

  it('ordena produtos em 2+ mercados pela maior diferença em R$ e inclui data de cada preço', () => {
    const res = maioresDiferencasDoPortal(
      [prod('p1', 'Café 500g'), prod('p2', 'Azeite 500ml'), prod('p3', 'Só um mercado')],
      [
        preco({ productId: 'p1', marketId: 'a', price: 15, collectedAt: '2026-12-25T10:00:00Z' }),
        preco({ productId: 'p1', marketId: 'b', price: 22, collectedAt: '2026-12-24T10:00:00Z' }),
        preco({ productId: 'p2', marketId: 'a', price: 35.99, collectedAt: '2026-12-25T16:00:00Z' }),
        preco({ productId: 'p2', marketId: 'b', price: 99.9, collectedAt: '2026-12-25T16:00:00Z' }),
        preco({ productId: 'p3', marketId: 'a', price: 10 }),
      ],
      { a: 'Atacadão', b: 'Festval' },
      5,
    )
    expect(res).toEqual([
      {
        id: 'p2',
        nome: 'Azeite 500ml',
        imagem: null,
        categoria: 'cat-1',
        subcategoria: null,
        menor: { preco: 35.99, mercado: 'Atacadão', coleta: '25/12', coletadoEm: '2026-12-25T16:00:00Z' },
        maior: { preco: 99.9, mercado: 'Festval', coleta: '25/12', coletadoEm: '2026-12-25T16:00:00Z' },
        diferenca: 63.91,
      },
      {
        id: 'p1',
        nome: 'Café 500g',
        imagem: null,
        categoria: 'cat-1',
        subcategoria: null,
        menor: { preco: 15, mercado: 'Atacadão', coleta: '25/12', coletadoEm: '2026-12-25T10:00:00Z' },
        maior: { preco: 22, mercado: 'Festval', coleta: '24/12', coletadoEm: '2026-12-24T10:00:00Z' },
        diferenca: 7,
      },
    ])
  })

  it('ignora itens sem estoque e respeita o limite', () => {
    const res = maioresDiferencasDoPortal(
      [prod('p1', 'Item 1'), prod('p2', 'Item 2')],
      [
        preco({ productId: 'p1', marketId: 'a', price: 10 }),
        preco({ productId: 'p1', marketId: 'b', price: 50, availability: 'OUT_OF_STOCK' }),
        preco({ productId: 'p2', marketId: 'a', price: 10 }),
        preco({ productId: 'p2', marketId: 'b', price: 20 }),
      ],
      {},
      1,
    )
    expect(res).toHaveLength(1)
    expect(res[0].id).toBe('p2')
  })
})
