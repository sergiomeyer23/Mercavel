import { describe, expect, it } from 'vitest'
import { analisarBase } from './relatorio-qualidade.mjs'

const agora = new Date('2026-12-20T18:00:00Z')

describe('analisarBase', () => {
  it('conta cobertura, spread suspeito e coleta vencida', () => {
    const r = analisarBase({
      agora,
      coletas: { muffato: '2026-12-20T15:00:00Z', irani: '2026-12-17T15:00:00Z' },
      produtos: [
        { id: 'a', n: 'Arroz 5kg', b: 'Camil', q: 5, u: 'KG', c: 'cat-mercearia', i: 'foto', d: 'op&ccedil;&atilde;o' },
        { id: 'b', n: 'Arroz 5kg', b: 'Camil', q: 5, u: 'KG', c: 'cat-mercearia', i: 'foto' },
        { id: 'c', n: 'Leite 1L', b: null, q: 1, u: 'L' },
      ],
      precos: [
        { p: 'a', m: 'muffato', v: 10, a: 1 },
        { p: 'a', m: 'irani', v: 25, a: 1 },
        { p: 'b', m: 'muffato', v: 11, a: 1 },
        { p: 'c', m: 'muffato', v: 5, a: 0 },
      ],
    })
    expect(r.produtos).toBe(3)
    expect(r.precosComEstoque).toBe(3)
    expect(r.mercadosPorProduto).toEqual({ 2: 1, 1: 1, 0: 1 })
    expect(r.spreadsSuspeitos).toHaveLength(1)
    expect(r.spreadsSuspeitos[0]).toMatchObject({ id: 'a', menor: 10, maior: 25 })
    expect(r.duplicadosExatos).toBe(1)
    expect(r.semMarca).toBe(1)
    expect(r.descricaoComEntidadeHtml).toBe(1)
    expect(r.idadeColetasHoras).toEqual({ muffato: 3, irani: 75 })
    expect(r.alertas).toHaveLength(2)
  })

  it('base saudavel nao gera alerta', () => {
    const r = analisarBase({
      agora,
      coletas: { muffato: '2026-12-20T15:00:00Z' },
      produtos: [{ id: 'a', n: 'Arroz 5kg', b: 'Camil', q: 5, u: 'KG', c: 'cat', i: 'foto' }],
      precos: [
        { p: 'a', m: 'muffato', v: 10, a: 1 },
        { p: 'a', m: 'irani', v: 11, a: 1 },
      ],
    })
    expect(r.alertas).toEqual([])
    expect(r.spreadsSuspeitos).toEqual([])
  })
})
