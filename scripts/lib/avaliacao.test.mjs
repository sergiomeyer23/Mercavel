import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { avaliarPares } from './avaliacao.mjs'

describe('avaliarPares', () => {
  it('conta acerto, casamento errado e casamento perdido', () => {
    const r = avaliarPares([
      { a: { nome: 'Arroz Camil 5kg', marca: 'Camil' }, b: { nome: 'Arroz Camil 5kg', marca: 'Camil' }, mesmo: true },
      { a: { nome: 'Arroz Tipo 1 Camil 5kg', marca: 'Camil' }, b: { nome: 'Arroz Tipo 2 Camil 5kg', marca: 'Camil' }, mesmo: false },
      { a: { nome: 'Arroz Camil 5kg', marca: 'Camil' }, b: { nome: 'Feijao Camil 5kg', marca: 'Camil' }, mesmo: true },
    ])
    expect(r).toMatchObject({ total: 3, vp: 1, fp: 0, fn: 1, vn: 1, precisao: 1, revocacao: 0.5 })
    expect(r.erros).toHaveLength(1)
    expect(r.erros[0].tipo).toBe('nao-casou')
  })

  it('o conjunto de ouro nao tem casamento errado e mantem a revocacao', () => {
    const pares = JSON.parse(readFileSync(new URL('../../dados/avaliacao-pareamento.json', import.meta.url), 'utf8'))
    const r = avaliarPares(pares)
    expect(r.fp, JSON.stringify(r.erros)).toBe(0)
    expect(r.revocacao).toBeGreaterThanOrEqual(0.9)
  })
})
