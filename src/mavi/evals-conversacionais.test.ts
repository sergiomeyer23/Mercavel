import { describe, expect, it } from 'vitest'
import { normalizarTexto } from './base'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'
import { CASOS_EVAL, type CasoEval, type ExpectativaTurno } from './evals-conversacionais/casos'
import { linhaCard } from './ferramentas'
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

function rotuloDaLinha(estado: EstadoMavi, indice: number): string {
  const linha = estado.linhas[indice]
  const canonico = linha.estado.tipo === 'sem_preco' ? linha.estado.nome : ''
  // O item é o que ele resolveu ser ("arros" → Arroz), não o texto digitado:
  // o rótulo do card traz o nome real do produto casado.
  const resolvido = linhaCard(base, linha).rotulo
  return normalizarTexto(`${linha.pedido.termo} ${canonico} ${resolvido}`)
}

function indiceDoTermo(estado: EstadoMavi, termo: string): number {
  const alvo = normalizarTexto(termo)
  return estado.linhas.findIndex((_, i) => rotuloDaLinha(estado, i).includes(alvo))
}

function conferir(caso: CasoEval, turno: number, espera: ExpectativaTurno, contexto: {
  estado: EstadoMavi
  texto: string
  intencao: string | null
  acao: string | null
}) {
  const onde = `${caso.id} turno ${turno + 1}`
  const { estado, texto } = contexto
  const textoNorm = normalizarTexto(texto)
  if (espera.intencao) {
    const aceitas = Array.isArray(espera.intencao) ? espera.intencao : [espera.intencao]
    expect(aceitas, `${onde}: intenção ${contexto.intencao}`).toContain(contexto.intencao)
  }
  if (espera.acao) {
    const aceitas = Array.isArray(espera.acao) ? espera.acao : [espera.acao]
    expect(aceitas, `${onde}: ação ${contexto.acao}`).toContain(contexto.acao)
  }
  for (const termo of espera.listaContem ?? []) {
    expect(indiceDoTermo(estado, termo), `${onde}: lista deveria conter "${termo}"`).toBeGreaterThanOrEqual(0)
  }
  for (const termo of espera.listaNaoContem ?? []) {
    expect(indiceDoTermo(estado, termo), `${onde}: lista NÃO deveria conter "${termo}"`).toBe(-1)
  }
  if (espera.totalLinhas !== undefined) {
    expect(estado.linhas.length, `${onde}: total de linhas`).toBe(espera.totalLinhas)
  }
  for (const [termo, quantidade] of Object.entries(espera.quantidadeDe ?? {})) {
    const indice = indiceDoTermo(estado, termo)
    expect(indice, `${onde}: quantidade de "${termo}"`).toBeGreaterThanOrEqual(0)
    expect(estado.linhas[indice].pedido.quantidadeCompra, `${onde}: qtd de "${termo}"`).toBe(quantidade)
  }
  for (const trecho of espera.textoContem ?? []) {
    expect(textoNorm, `${onde}: texto deveria conter "${trecho}"`).toContain(normalizarTexto(trecho))
  }
  if (espera.textoContemAlgum) {
    const algum = espera.textoContemAlgum.some((trecho) => textoNorm.includes(normalizarTexto(trecho)))
    expect(algum, `${onde}: texto deveria conter um de ${espera.textoContemAlgum.join(' | ')}`).toBe(true)
  }
  for (const trecho of espera.textoNaoContem ?? []) {
    expect(textoNorm, `${onde}: texto NÃO deveria conter "${trecho}"`).not.toContain(normalizarTexto(trecho))
  }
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
    console.log(`\n=== EVALS CONVERSACIONAIS (${total} casos, ${pendentes} pendentes da chave) ===\n${linhas.join('\n')}`)
    expect(total).toBeGreaterThanOrEqual(100)
  })
})
