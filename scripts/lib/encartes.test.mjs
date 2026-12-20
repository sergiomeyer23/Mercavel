import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { camposDoClube } from './clube.mjs'
import { aplicarEncartes } from './encartes.mjs'
import { MERCADOS } from './mercados.mjs'

const HOJE = '2026-12-20'
const CLUBES = { muffato: 'ClubeFato' }
const encarte = (mais = {}) => ({
  mercado: 'muffato',
  de: '2026-12-14',
  ate: '2026-12-24',
  condicao: 'loja física',
  itens: [{ precoNormal: 10, precoClube: 8, eans: ['1'] }],
  ...mais,
})
const base = (preco = 10.3) => new Map([['1', { muffato: { preco }, festval: { preco: 9 } }]])
const aplicar = (porEan, encartes, hoje = HOJE) => aplicarEncartes(porEan, { encartes }, CLUBES, hoje)

describe('aplicarEncartes', () => {
  it('põe o preço de clube só no mercado do encarte e não mexe no preço normal', () => {
    const porEan = base()
    const { contagem, avisos } = aplicar(porEan, [encarte()])
    expect(porEan.get('1')).toEqual({
      muffato: { preco: 10.3, precoClube: 8, clube: 'ClubeFato', clubeAte: '2026-12-24', condicaoClube: 'loja física' },
      festval: { preco: 9 },
    })
    expect(camposDoClube(porEan.get('1').muffato, undefined, HOJE)).toEqual({
      vc: 8,
      cl: 'ClubeFato',
      cc: 'loja física',
      cf: '2026-12-24',
    })
    expect(contagem.muffato.usados).toBe(1)
    expect(avisos).toEqual([])
  })
  it('a condição do item vale mais que a do encarte', () => {
    const porEan = base()
    aplicar(porEan, [encarte({ itens: [{ precoNormal: 10, precoClube: 8, condicao: 'até 3', eans: ['1'] }] })])
    expect(porEan.get('1').muffato.condicaoClube).toBe('até 3')
  })
  it('produto em dois encartes: vale o primeiro da lista', () => {
    const porEan = base()
    const geral = encarte({ itens: [{ precoNormal: 10, precoClube: 7, eans: ['1'] }] })
    aplicar(porEan, [encarte(), geral])
    expect(porEan.get('1').muffato.precoClube).toBe(8)
  })
  it('fora da validade não entra, e avisa que precisa ler o novo', () => {
    for (const hoje of ['2026-12-13', '2026-12-25']) {
      const porEan = base()
      const { avisos } = aplicar(porEan, [encarte()], hoje)
      expect(porEan.get('1').muffato).toEqual({ preco: 10.3 })
      expect(avisos).toHaveLength(1)
      expect(avisos[0]).toContain('leia o novo')
    }
    const porEan = base()
    expect(aplicar(porEan, [encarte()], '2026-12-24').contagem.muffato.usados).toBe(1)
  })
  it('preço normal longe do encarte ou já menor que o de clube: fica só o normal', () => {
    for (const preco of [14, 7, 8]) {
      const porEan = base(preco)
      aplicar(porEan, [encarte()])
      expect(porEan.get('1').muffato).toEqual({ preco })
    }
  })
  it('arquivo ou item estragado não derruba a montagem: avisa e segue', () => {
    for (const dados of [null, {}, { encartes: 'x' }, { encartes: [null] }]) {
      expect(aplicarEncartes(base(), dados, CLUBES, HOJE).avisos).toHaveLength(1)
    }
    const porEan = base()
    const itens = [null, { precoClube: 8, eans: ['1'] }, { precoNormal: 10, precoClube: 8 }, ...encarte().itens]
    const { avisos } = aplicar(porEan, [encarte({ itens }), encarte({ ate: 'amanhã' })])
    expect(porEan.get('1').muffato.precoClube).toBe(8)
    expect(avisos).toHaveLength(2)
  })
})

describe('dados/encartes-clube.json', () => {
  const { encartes } = JSON.parse(readFileSync(new URL('../../dados/encartes-clube.json', import.meta.url), 'utf8'))
  it('todo encarte tem fonte oficial, validade e preços coerentes', () => {
    for (const e of encartes) {
      const mercado = MERCADOS[e.mercado]
      expect(mercado.clubeNoEncarte, e.id).toBeTruthy()
      expect(new URL(e.fonte).host, e.id).toBe(new URL(mercado.base).host)
      expect(e.de <= e.ate, e.id).toBe(true)
      for (const i of e.itens) {
        expect(i.precoClube, i.produto).toBeGreaterThan(0)
        expect(i.precoClube, i.produto).toBeLessThan(i.precoNormal)
        expect(i.eans.length, i.produto).toBeGreaterThan(0)
        for (const ean of i.eans) expect(ean, i.produto).toMatch(/^\d{8,14}$/)
      }
    }
  })
})
