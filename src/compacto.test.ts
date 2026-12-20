import { describe, expect, it } from 'vitest'
import { expandirPrecos, expandirProdutos } from './compacto'
import type { PrecoCompacto } from './compacto'

describe('expandirProdutos', () => {
  it('mapeia a foto do produto compacto', () => {
    const [produto] = expandirProdutos([
      {
        id: 'panettone-1',
        n: 'Panettone Bauducco 400g',
        b: 'Bauducco',
        q: 400,
        u: 'G',
        t: '400 g',
        c: 'cat-padaria',
        s: null,
        i: 'https://muffatosupermercados.vteximg.com.br/arquivos/ids/412950/7891962027388.png',
      },
    ])
    expect(produto.imageUrl).toBe(
      'https://muffatosupermercados.vteximg.com.br/arquivos/ids/412950/7891962027388.png',
    )
  })
  it('sem foto, imageUrl é null', () => {
    const [produto] = expandirProdutos([
      { id: 'x-1', n: 'Produto X', b: null, q: 1, u: 'UN', t: '1 un', c: 'cat-outros', s: null },
    ])
    expect(produto.imageUrl).toBeNull()
  })
  it('mapeia a descrição e o código de barras', () => {
    const [produto] = expandirProdutos(
      [
        {
          id: 'omo-1',
          n: 'Sabão em Pó Omo 2,4kg',
          b: 'Omo',
          q: 2.4,
          u: 'KG',
          t: '2,4 kg',
          c: 'cat-limpeza',
          s: null,
          d: 'Pó ultrafino que remove manchas.',
        },
      ],
      { 'omo-1': '7891150067416' },
    )
    expect(produto.description).toBe('Pó ultrafino que remove manchas.')
    expect(produto.ean).toBe('7891150067416')
  })
  it('sem descrição e sem EAN, os dois são null', () => {
    const [produto] = expandirProdutos([
      { id: 'x-1', n: 'Produto X', b: null, q: 1, u: 'UN', t: '1 un', c: 'cat-outros', s: null },
    ])
    expect(produto.description).toBeNull()
    expect(produto.ean).toBeNull()
  })
})

describe('expandirPrecos', () => {
  const AGORA = new Date('2026-12-20T15:00:00Z')
  // linha de antes do clube existir na base
  const antiga: PrecoCompacto = { p: 'wafer', m: 'riviera', v: 4.79, a: 1, l: 'https://x', k: null }
  const abrir = (extra: Partial<PrecoCompacto>, agora = AGORA) =>
    expandirPrecos([{ ...antiga, ...extra }], {}, agora)[0]

  it('base antiga, sem os campos de clube, continua igual', () => {
    const preco = abrir({})
    expect(preco.price).toBe(4.79)
    expect(preco).not.toHaveProperty('club')
  })
  it('traz o preço de clube separado e mantém o normal', () => {
    const preco = abrir({ vc: 3.49, cl: 'Clube Riviera', cc: 'limite de 6 por cliente', cf: '2026-12-21' })
    expect(preco.price).toBe(4.79)
    expect(preco.club).toEqual({
      price: 3.49,
      name: 'Clube Riviera',
      condition: 'limite de 6 por cliente',
      until: '2026-12-21',
    })
  })
  it('oferta vencida some, contando o dia no horário de Brasília', () => {
    const clube = { vc: 3.49, cl: 'Clube Riviera', cf: '2026-12-20' }
    expect(abrir(clube, new Date('2026-12-21T02:00:00Z')).club?.price).toBe(3.49) // 23h do dia 20
    expect(abrir(clube, new Date('2026-12-21T04:00:00Z')).club).toBeUndefined()
  })
  it('preço de clube sem nome, ou que não é menor, é ignorado', () => {
    expect(abrir({ vc: 3.49 }).club).toBeUndefined()
    expect(abrir({ vc: 4.79, cl: 'Clube Riviera' }).club).toBeUndefined()
  })
})
