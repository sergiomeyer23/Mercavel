import { describe, expect, it } from 'vitest'
import { VALIDADE_DIAS, arquivoVencido } from './leitura.mjs'

const agora = new Date('2026-12-08T12:00:00.000Z')
const haDias = (dias, extraMs = 0) => new Date(agora.getTime() - dias * 24 * 60 * 60 * 1000 - extraMs).toISOString()

describe('arquivoVencido', () => {
  it('a validade padrao e de 3 dias', () => {
    expect(VALIDADE_DIAS).toBe(3)
  })
  it('arquivo de hoje e de dentro do prazo nao vence', () => {
    expect(arquivoVencido(agora.toISOString(), agora)).toBe(false)
    expect(arquivoVencido(haDias(2), agora)).toBe(false)
  })
  it('exatamente no limite ainda vale', () => {
    expect(arquivoVencido(haDias(3), agora)).toBe(false)
  })
  it('um instante depois do limite vence', () => {
    expect(arquivoVencido(haDias(3, 1), agora)).toBe(true)
    expect(arquivoVencido(haDias(4), agora)).toBe(true)
  })
  it('sem data ou com data invalida conta como vencido', () => {
    expect(arquivoVencido(null, agora)).toBe(true)
    expect(arquivoVencido(undefined, agora)).toBe(true)
    expect(arquivoVencido('', agora)).toBe(true)
    expect(arquivoVencido('ontem', agora)).toBe(true)
    expect(arquivoVencido(123, agora)).toBe(true)
  })
  it('aceita outro prazo', () => {
    expect(arquivoVencido(haDias(2), agora, 1)).toBe(true)
    expect(arquivoVencido(haDias(2), agora, 7)).toBe(false)
  })
})
