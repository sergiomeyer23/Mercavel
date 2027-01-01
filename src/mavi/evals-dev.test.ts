import { describe, expect, it } from 'vitest'
import { baseMaviNoServidor } from './base-servidor'
import { avaliarCasos, type CasoEval } from './evals-dev/avaliador'
import { CASOS_ALIMENTOS } from './evals-dev/casos-alimentos'
import { CASOS_CASA_E_COMANDOS } from './evals-dev/casos-casa-e-comandos'
import { CASOS_SEGUNDA_LEVA } from './evals-dev/casos-segunda-leva'
import { CASOS_TERCEIRA_LEVA } from './evals-dev/casos-terceira-leva'

const PRIMEIRA_LEVA = [...CASOS_ALIMENTOS, ...CASOS_CASA_E_COMANDOS]

// Eval é medição: imprime o placar e não exige 100%. Quem trava regressão de
// comportamento são os outros testes da Mavi.
function medir(nome: string, casos: CasoEval[]): void {
  const placar = avaliarCasos(baseMaviNoServidor(), casos)
  const linhas = [
    `== ${nome}: ${casos.length} frases`,
    `parser ${placar.parser.acertos}/${placar.parser.total}`,
    `matching ${placar.matching.acertos}/${placar.matching.total}`,
    ...placar.falhas.map((falha) => `[${falha.etapa}] ${falha.frase} => ${falha.motivo}`),
    ...placar.dependemDeDecisao.map((texto) => `[decisão aberta] ${texto}`),
  ]
  console.log(linhas.join('\n'))
  expect(placar.parser.total).toBe(casos.length)
}

describe('evals de desenvolvimento da Mavi', () => {
  it('tem pelo menos 120 frases, sem repetição dentro de cada leva', () => {
    for (const casos of [PRIMEIRA_LEVA, CASOS_SEGUNDA_LEVA, CASOS_TERCEIRA_LEVA]) {
      expect(new Set(casos.map((caso) => caso.frase)).size).toBe(casos.length)
    }
    expect(PRIMEIRA_LEVA.length).toBeGreaterThanOrEqual(120)
    expect(baseMaviNoServidor().produtos.length).toBeGreaterThan(5_000)
  })

  it('mede a primeira leva', () => medir('primeira leva', PRIMEIRA_LEVA), 120_000)
  it('mede a segunda leva', () => medir('segunda leva', CASOS_SEGUNDA_LEVA), 120_000)
  it('mede a terceira leva', () => medir('terceira leva', CASOS_TERCEIRA_LEVA), 120_000)
})
