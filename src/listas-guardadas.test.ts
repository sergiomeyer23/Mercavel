import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { situacaoDoPreco, validarAcompanhados } from './acompanhados'
import type { PrecoFarmacia } from './farmacia'
import { validarMeusRemedios } from './meus-remedios'
import { PATROCINIOS, patrocinioDoLugar } from './patrocinio'
import type { Patrocinio } from './patrocinio'
import { agruparPorEan, buscarRemedios, contaDoMes, eanValido, lembreteMensal, parteDoEan } from './remedios'
import type { Remedio } from './remedios'

const EAN = '7891234567895'
const EAN2 = '7896004703398'

describe('preços acompanhados', () => {
  const item = { productId: 'a', precoSalvo: 10, desde: '2026-12-01', alvo: null }

  it('descarta o que não tem forma de item e repetidos', () => {
    expect(validarAcompanhados(null)).toEqual([])
    expect(validarAcompanhados([item, item, null, { productId: 'b' }, { ...item, productId: 'c', alvo: -1 }])).toEqual([
      item, { ...item, productId: 'c' },
    ])
  })

  it('sem alvo avisa em qualquer queda; com alvo, só quando chega nele', () => {
    expect(situacaoDoPreco(item, 9.99)).toBe('baixou')
    expect(situacaoDoPreco(item, 10)).toBe('esperando')
    expect(situacaoDoPreco(item, 11)).toBe('subiu')
    expect(situacaoDoPreco(item, null)).toBe('sem-preco')
    expect(situacaoDoPreco({ ...item, alvo: 8 }, 9)).toBe('esperando')
    expect(situacaoDoPreco({ ...item, alvo: 8 }, 8)).toBe('baixou')
  })
})

describe('remédios', () => {
  const p = (farmacia: string, preco: number, ean = EAN, dataColeta = '2026-12-22'): PrecoFarmacia => ({
    ean, nome: 'Losartana 50mg', marca: '', farmacia, preco, dataColeta,
  })

  it('só junta por código de barras de verdade', () => {
    expect(eanValido(EAN)).toBe(true)
    expect(eanValido('7891234567890')).toBe(false)
    expect(eanValido('123')).toBe(false)
    expect(agruparPorEan([p('A', 5, '123'), p('B', 5, '')])).toEqual([])
  })

  it('agrupa por rede, do mais barato pro mais caro, com o preço mais recente de cada uma', () => {
    const [r] = agruparPorEan([p('A', 9), p('B', 5), p('A', 4, EAN, '2026-12-01')])
    expect(r.precos.map((x) => [x.farmacia, x.preco])).toEqual([['B', 5], ['A', 9]])
  })

  it('a busca exige todas as palavras e ignora acento', () => {
    const r = agruparPorEan([p('A', 9)])
    expect(buscarRemedios(r, 'LOSARTÁNA 50')).toHaveLength(1)
    expect(buscarRemedios(r, 'losartana 100')).toHaveLength(0)
    expect(buscarRemedios(r, '  ')).toHaveLength(0)
  })

  it('a conta do mês multiplica as caixas e só soma "tudo junto" em quem tem a lista inteira', () => {
    const r = (ean: string, precos: [string, number][]): Remedio => ({
      ean, nome: '', marca: '', precos: precos.map(([farmacia, preco]) => ({ farmacia, preco, dataColeta: '2026-12-22' })),
    })
    const conta = contaDoMes([
      { remedio: r(EAN, [['A', 5], ['B', 6]]), caixas: 2 },
      { remedio: r(EAN2, [['B', 10.1], ['C', 11]]), caixas: 1 },
    ])
    expect(conta).toEqual({ dividido: 20.1, redesNoDividido: 2, tudoJunto: [{ farmacia: 'B', total: 22.1 }] })
    expect(contaDoMes([])).toBeNull()
  })

  it('a parte cabe no número de partes e a lista guardada é validada', () => {
    expect(parteDoEan(EAN)).toBeLessThan(128)
    expect(validarMeusRemedios([{ ean: EAN, nome: 'x', caixas: 99 }, { ean: 'x', nome: 'y', caixas: 1 }, { ean: EAN2, nome: 'z', caixas: 0 }]))
      .toEqual([{ ean: EAN, nome: 'x', caixas: 20 }])
  })

  it('o lembrete é mensal, começa no próximo dia escolhido e não cita remédio', () => {
    const agora = new Date(2026, 11, 22, 12)
    expect(lembreteMensal(5, 'https://x', agora)).toContain('DTSTART;TZID=America/Sao_Paulo:20270105T090000')
    expect(lembreteMensal(28, 'https://x', agora)).toContain('DTSTART;TZID=America/Sao_Paulo:20261228T090000')
    expect(lembreteMensal(5, 'https://x', agora)).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=5')
    expect(lembreteMensal(5, 'https://x', agora)).not.toMatch(/rem[eé]dio/i)
  })
})

describe('espaço patrocinado', () => {
  const anuncio: Patrocinio = { empresa: 'X', texto: '', link: 'https://x', inicio: '2026-12-01', fim: '2026-12-31', lugares: ['quedas'] }

  it('só aparece no lugar e no período contratados', () => {
    expect(patrocinioDoLugar('quedas', '2026-12-31', [anuncio])).toBe(anuncio)
    expect(patrocinioDoLugar('quedas', '2027-01-01', [anuncio])).toBeNull()
    expect(patrocinioDoLugar('supermercados', '2026-12-10', [anuncio])).toBeNull()
    expect(patrocinioDoLugar('quedas', '2026-12-10', [{ ...anuncio, link: 'javascript:alert(1)' }])).toBeNull()
  })

  it('a privacidade só pode dizer que não há anúncios enquanto a lista está vazia', () => {
    const privacidade = readFileSync(new URL('./app/privacidade/page.tsx', import.meta.url), 'utf8').replace(/\s+/g, ' ')
    expect(/não tem anúncios/.test(privacidade)).toBe(PATROCINIOS.length === 0)
  })
})
