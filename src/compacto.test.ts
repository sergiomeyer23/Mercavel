import { describe, expect, it } from 'vitest'
import { expandirProdutos } from './compacto'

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
    expect(produto.imageUrl).toBe('https://muffatosupermercados.vteximg.com.br/arquivos/ids/412950/7891962027388.png')
  })
  it('sem foto, imageUrl é null', () => {
    const [produto] = expandirProdutos([
      { id: 'x-1', n: 'Produto X', b: null, q: 1, u: 'UN', t: '1 un', c: 'cat-outros', s: null },
    ])
    expect(produto.imageUrl).toBeNull()
  })
})
