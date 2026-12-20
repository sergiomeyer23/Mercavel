import { describe, expect, it } from 'vitest'
import { camposDoClube } from './clube.mjs'

const HOJE = '2026-12-20'
const oferta = {
  preco: 4.79,
  precoClube: 3.49,
  clube: 'Clube Riviera',
  condicaoClube: 'limite de 6 por cliente',
  clubeAte: '2026-12-21',
}

describe('camposDoClube', () => {
  it('grava preço, nome, condição e validade', () => {
    expect(camposDoClube(oferta, 'Clube Riviera', HOJE)).toEqual({
      vc: 3.49,
      cl: 'Clube Riviera',
      cc: 'limite de 6 por cliente',
      cf: '2026-12-21',
    })
  })
  it('coleta antiga sem os campos novos: usa o nome do clube do mercado e não inventa condição', () => {
    expect(camposDoClube({ preco: 10, precoClube: 8 }, 'Clubi', HOJE)).toEqual({ vc: 8, cl: 'Clubi' })
    expect(camposDoClube({ preco: 10 }, 'Clubi', HOJE)).toEqual({})
    expect(camposDoClube({ preco: 10, precoClube: null }, undefined, HOJE)).toEqual({})
  })
  it('igual ou maior que o normal não é gravado', () => {
    expect(camposDoClube({ ...oferta, precoClube: 4.79 }, 'x', HOJE)).toEqual({})
    expect(camposDoClube({ ...oferta, precoClube: 5 }, 'x', HOJE)).toEqual({})
  })
  it('vale até o último dia e some no dia seguinte', () => {
    expect(camposDoClube(oferta, 'x', '2026-12-21').vc).toBe(3.49)
    expect(camposDoClube(oferta, 'x', '2026-12-22')).toEqual({})
  })
})
