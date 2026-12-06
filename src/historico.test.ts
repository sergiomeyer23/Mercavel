import { describe, expect, it } from 'vitest'
import { readdirSync } from 'node:fs'
import {
  carregarHistoricoDoProduto,
  degrausDoEixo,
  diaDeBrasilia,
  mediaDosValores,
  parteDoProduto,
  PARTES_DO_HISTORICO,
  resumoDaSerie,
  serieDoMenorPreco,
  seriesDiarias,
  somarDias,
  veredictoDoMenorPreco,
} from './historico'
import { products } from './data'
import produtosJson from './data/products.json'

describe('seriesDiarias', () => {
  it('repete o preço até a próxima mudança e deixa null antes do primeiro ponto', () => {
    const { dias, series } = seriesDiarias(
      {
        muffato: [
          ['2026-12-02', 10],
          ['2026-12-04', 9],
        ],
      },
      '2026-12-05',
      5,
    )
    expect(dias).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(series).toEqual([{ marketId: 'muffato', valores: [null, 10, 10, 9, 9] }])
  })
  it('mostra o buraco quando o mercado ficou sem estoque', () => {
    const { series } = seriesDiarias(
      {
        festval: [
          ['2026-12-01', 5],
          ['2026-12-02', null],
          ['2026-12-03', 6],
        ],
      },
      '2026-12-03',
      3,
    )
    expect(series[0].valores).toEqual([5, null, 6])
  })
  it('descarta mercado sem nenhum preço na janela', () => {
    const { series } = seriesDiarias({ festval: [['2026-12-10', 5]] }, '2026-12-03', 3)
    expect(series).toEqual([])
  })
})

describe('resumoDaSerie', () => {
  it('pega início, atual, menor e maior', () => {
    expect(resumoDaSerie([null, 10, 12, 8, 9])).toEqual({ inicio: 10, atual: 9, menor: 8, maior: 12 })
  })
  it('devolve null sem valores e atual null quando sumiu no fim', () => {
    expect(resumoDaSerie([null, null])).toBeNull()
    expect(resumoDaSerie([5, null])?.atual).toBeNull()
  })
})

describe('serieDoMenorPreco / mediaDosValores / veredictoDoMenorPreco', () => {
  const series = [
    { marketId: 'muffato', valores: [21.5, 21.5, 20.9] },
    { marketId: 'atacadao', valores: [19.99, 20.9, null] },
    { marketId: 'festval', valores: [27.99, 20.9, 20.9] },
  ]

  it('pega o menor preço de cada dia e quem tinha esse preço', () => {
    expect(serieDoMenorPreco(series)).toEqual({
      valores: [19.99, 20.9, 20.9],
      mercados: ['atacadao', 'atacadao', 'muffato'],
    })
  })
  it('dia sem preço em nenhum mercado fica null e não quebra a média', () => {
    expect(serieDoMenorPreco([{ marketId: 'a', valores: [null, 10] }])).toEqual({
      valores: [null, 10],
      mercados: [null, 'a'],
    })
    expect(mediaDosValores([null, 10, 20])).toBe(15)
    expect(mediaDosValores([null, null])).toBeNull()
  })
  it('hoje no menor preço: veredicto menor, com o mercado de hoje', () => {
    expect(veredictoDoMenorPreco(series)).toEqual({
      tipo: 'acima',
      atual: 20.9,
      menor: 19.99,
      media: 20.596666666666668,
      mercado: 'muffato',
      diferenca: 0.9100000000000001,
    })
    const noMenor = [
      { marketId: 'muffato', valores: [21.5, 19.99] },
      { marketId: 'atacadao', valores: [20.9, 20.9] },
    ]
    expect(veredictoDoMenorPreco(noMenor)?.tipo).toBe('menor')
    expect(veredictoDoMenorPreco(noMenor)?.mercado).toBe('muffato')
  })
  it('sem preço no último dia: veredicto sem-estoque', () => {
    expect(
      veredictoDoMenorPreco([{ marketId: 'a', valores: [10, null] }]),
    ).toEqual({ tipo: 'sem-estoque', atual: null, menor: 10, media: 10, mercado: null, diferenca: 0 })
  })
  it('sem nenhum valor: veredicto null', () => {
    expect(veredictoDoMenorPreco([{ marketId: 'a', valores: [null, null] }])).toBeNull()
  })
})

describe('degrausDoEixo', () => {
  it('devolve degraus redondos dentro do intervalo', () => {
    expect(degrausDoEixo(17.2, 29.07)).toEqual([20, 25])
    expect(degrausDoEixo(19.48, 21.5)).toEqual([20, 21])
    expect(degrausDoEixo(0, 100)).toEqual([0, 50, 100])
  })
  it('sem intervalo: lista vazia', () => {
    expect(degrausDoEixo(20, 20)).toEqual([])
  })
})

describe('datas', () => {
  it('converte para o dia de Cascavel e soma dias', () => {
    expect(diaDeBrasilia('2026-12-03T02:00:00Z')).toBe('2026-12-02')
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('partes do histórico', () => {
  it('cada uma das partes gravadas é carregada e traz o produto certo', async () => {
    const arquivos = readdirSync(new URL('./data/historico/', import.meta.url)).filter((a) => a.endsWith('.json'))
    expect(arquivos).toHaveLength(PARTES_DO_HISTORICO)
    const umPorParte = new Map<string, string>()
    for (const { id } of produtosJson as { id: string }[]) {
      if (!umPorParte.has(parteDoProduto(id))) umPorParte.set(parteDoProduto(id), id)
    }
    for (const [parte, id] of umPorParte) {
      const gravado = (await import(`./data/historico/${parte}.json`)).default as Record<string, unknown>
      expect(await carregarHistoricoDoProduto(id)).toEqual(gravado[id] ?? {})
    }
    // lê as 32 partes (~1,3 MB): passa do limite padrão de 5 s quando os testes rodam em paralelo
  }, 60_000)
})

describe('histórico gravado', () => {
  it('acha o histórico de um produto da base na parte certa, com pontos válidos', async () => {
    expect(products).toEqual([]) // a base não é carregada só por importar o histórico
    const id = (produtosJson as { id: string }[])[0].id
    const historico = await carregarHistoricoDoProduto(id)
    for (const pontos of Object.values(historico)) {
      for (const [dia, valor] of pontos) {
        expect(dia).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(valor === null || valor > 0).toBe(true)
      }
    }
    expect(await carregarHistoricoDoProduto('nao-existe-zzzzzz')).toEqual({})
  })
})
