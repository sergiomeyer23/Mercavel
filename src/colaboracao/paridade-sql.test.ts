import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REGRAS } from './regras'

// As regras de triagem existem duas vezes: em TypeScript (regras.ts, que o app usa) e em SQL
// (supabase/schema.sql, que o servidor aplica de verdade). Este teste falha se os números divergirem,
// em vez de deixar a diferença aparecer só em produção.
const sql = readFileSync(join(process.cwd(), 'supabase/schema.sql'), 'utf8')

describe('schema.sql espelha REGRAS', () => {
  it('limite diário de envios', () => {
    expect(sql).toContain(`envios_hoje >= ${REGRAS.limiteDiario}`)
  })
  it('janela de captura em minutos', () => {
    expect(sql).toContain(`> ${REGRAS.janelaCapturaMinutos} * 60`)
  })
  it('faixa de preço contra a mediana', () => {
    expect(sql).toContain(`NEW.preco / NEW.preco_referencia < ${REGRAS.faixaDePreco.min}`)
    expect(sql).toContain(`NEW.preco / NEW.preco_referencia > ${REGRAS.faixaDePreco.max}`)
  })
  it('preço máximo', () => {
    expect(sql).toContain(`NEW.preco > ${REGRAS.limites.precoMaximo}`)
  })
  it('confirmação: tolerância e validade em dias', () => {
    expect(sql).toContain(`<= ${REGRAS.confirmacao.tolerancia}`)
    expect(sql).toContain(`interval '${REGRAS.confirmacao.diasDeValidade} days'`)
  })
  it('pontos', () => {
    const { base, produtoDesatualizado, primeiroDoMercado, comNotaFiscal } = REGRAS.pontos
    expect(sql).toContain(`pontos_novos := ${base}`)
    expect(sql).toContain(`not tem_confirmado_recente then ${produtoDesatualizado}`)
    expect(sql).toContain(`not tem_confirmado_mercado then ${primeiroDoMercado}`)
    expect(sql).toContain(`coalesce(nota_ok, false) then ${comNotaFiscal}`)
  })
})
