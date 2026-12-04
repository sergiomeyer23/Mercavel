import { describe, expect, it } from 'vitest'
import { readdirSync } from 'node:fs'
import {
  carregarHistoricoDoProduto,
  diaDeBrasilia,
  parteDoProduto,
  PARTES_DO_HISTORICO,
  resumoDaSerie,
  seriesDiarias,
  somarDias,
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
