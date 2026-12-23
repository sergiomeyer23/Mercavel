import { describe, expect, it } from 'vitest'
import { distribuirLuzes } from './luzes'

describe('luzes da árvore', () => {
  const contar = (tipos: string[]) =>
    Object.fromEntries(['mercado', 'posto', 'farmacia'].map((t) => [t, tipos.filter((x) => x === t).length]))

  it('uma luz por lugar, na cor da área', () => {
    const tipos = distribuirLuzes({ mercados: 6, postos: 35, farmacias: 4 })
    expect(tipos).toHaveLength(45)
    expect(contar(tipos)).toEqual({ mercado: 6, posto: 35, farmacia: 4 })
  })

  it('espalha as cores raras: nunca duas farmácias seguidas', () => {
    const tipos = distribuirLuzes({ mercados: 6, postos: 35, farmacias: 4 })
    expect(tipos.some((t, i) => t === 'farmacia' && tipos[i + 1] === 'farmacia')).toBe(false)
  })

  it('aguenta uma área sem nenhum lugar', () => {
    expect(contar(distribuirLuzes({ mercados: 2, postos: 0, farmacias: 0 }))).toEqual({
      mercado: 2,
      posto: 0,
      farmacia: 0,
    })
  })
})
