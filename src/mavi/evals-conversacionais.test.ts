import { describe, expect, it } from 'vitest'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'
import { CASOS_EVAL, type CasoEval, type ExpectativaTurno } from './evals-conversacionais/casos'
import { avaliarTurno } from './evals-conversacionais/verificar'
import { criarBaseFixture } from './fixtures'
import { criarRastro } from './rastro-conversa'

// Executor da suíte conversacional (ver evals-conversacionais/casos.ts).
// Determinístico: roda o motor em modo fallback (sem provedor LLM), que é o
// modo de produção até a chave da Groq existir. Casos `requerLLM` são pulados
// e contados como pendentes — nunca simulados.

const base = criarBaseFixture()
const placar = new Map<string, { passou: number; falhou: number; pendentes: number }>()

function registrar(caso: CasoEval, resultado: 'passou' | 'falhou' | 'pendente') {
  const atual = placar.get(caso.categoria) ?? { passou: 0, falhou: 0, pendentes: 0 }
  if (resultado === 'passou') atual.passou += 1
  if (resultado === 'falhou') atual.falhou += 1
  if (resultado === 'pendente') atual.pendentes += 1
  placar.set(caso.categoria, atual)
}

function conferir(
  caso: CasoEval,
  turno: number,
  espera: ExpectativaTurno,
  contexto: {
    estado: EstadoMavi
    texto: string
    intencao: string | null
    acao: string | null
  },
) {
  // A avaliação mora em evals-conversacionais/verificar.ts (compartilhada com
  // o harness ao vivo); aqui ela vira asserção, com as mesmas mensagens.
  const falhas = avaliarTurno(base, caso, turno, espera, contexto)
  expect(falhas, falhas.map((f) => f.detalhe).join('\n')).toEqual([])
}

function rodarCaso(caso: CasoEval) {
  let estado = estadoVazio(new Date('2026-12-30T12:00:00.000Z'))
  caso.turnos.forEach((turno, indice) => {
    const rastro = criarRastro()
    const pedido: PedidoConversa = {
      versao: 1,
      idMensagem: `eval-${caso.id}-${indice}`,
      acao: 'mensagem',
      mensagem: turno.mensagem,
      estado,
    }
    const resposta = processarConversa(base, pedido, { agora: new Date('2026-12-30T12:00:00.000Z'), rastro })
    estado = resposta.estado
    conferir(caso, indice, turno.espera, {
      estado,
      texto: resposta.texto,
      intencao: rastro.interpretacao?.intencao ?? null,
      acao: rastro.interpretacao?.acao ?? null,
    })
  })
}

describe('evals conversacionais da Mavi', () => {
  for (const caso of CASOS_EVAL) {
    if (caso.requerLLM) {
      it.skip(`[pendente da chave] ${caso.id}`, () => {
        registrar(caso, 'pendente')
      })
      registrar(caso, 'pendente')
      continue
    }
    it(caso.id, () => {
      try {
        rodarCaso(caso)
        registrar(caso, 'passou')
      } catch (erro) {
        registrar(caso, 'falhou')
        throw erro
      }
    })
  }

  it('placar da suíte', () => {
    const linhas = [...placar.entries()].map(
      ([categoria, p]) => `${categoria}: ${p.passou} ok, ${p.falhou} falhas, ${p.pendentes} pendentes LLM`,
    )
    const total = CASOS_EVAL.length
    const pendentes = CASOS_EVAL.filter((c) => c.requerLLM).length
    console.log(
      `\n=== EVALS CONVERSACIONAIS (${total} casos, ${pendentes} pendentes da chave) ===\n${linhas.join('\n')}`,
    )
    expect(total).toBeGreaterThanOrEqual(100)
  })
})
