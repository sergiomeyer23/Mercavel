import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa, processarConversaAsync } from './conversa'
import { CASOS_EVAL, type CasoEval } from './evals-conversacionais/casos'
import { avaliarTurno, type AspectoFalha, type FalhaTurno } from './evals-conversacionais/verificar'
import { executarPlano } from './executor'
import { criarBaseFixture } from './fixtures'
import { interpretarComLLM } from './interpretador'
import { retirarInexistentes } from './portao-existencia'
import type { EntradaPlano, ProvedorLLM, SaidaDoProvedor } from './provedor-llm'
import { criarRastro, interpretacaoDoPlano, type RastroConversa } from './rastro-conversa'
import { revalidarEstado } from './resolucao-canonica'
import { montarResposta, type ContextoConversa } from './resposta-conversa'
import { textoDosRetirados } from './textos-conversa'

// Harness de eval AO VIVO (opt-in: MAVI_EVAL_LLM=1). Fora do CI e do
// `npm test` comum: chama a Groq de verdade pela ponte do conector
// (scripts/ponte-groq-eval.py, credencial só via surrogate).
//
// DESVIO REGISTRADO (31/12/2026): o modelo configurado em produção,
// llama-3.3-70b-versatile, NÃO existe para esta conta da Groq (404
// model_not_found; /models lista 11 modelos, sem ele). A medição roda com
// openai/gpt-oss-120b, o modelo de chat mais forte que a conta alcança.
// Os números de LLM são do gpt-oss-120b — os do llama seguem sem medição
// até a conta ter acesso a ele.
//
// Três medições, na mesma suíte de 106 casos:
//  1. regras nos 15 casos `requerLLM` (o que o fallback faz sozinho neles);
//  2. híbrido de produção (processarConversaAsync como está: o modelo só é
//     chamado quando precisaDoModelo abre o portão);
//  3. LLM forçado: TODA frase passa pelo modelo (mesmos passos do ramo LLM
//     do processarConversaAsync, sem o portão) — mede a camada LLM pura.
//     Plano inválido/falha do provedor cai para as regras, como em produção.
//
// Não asserta placar: LLM ao vivo não é determinístico. Mede, grava o JSON
// em evals-conversacionais/resultado-ao-vivo.json e imprime o resumo.
// Política de falha: 429 ganha UMA nova tentativa após 30s; 3 erros
// seguidos de chamada param a medição (o restante entra como não rodado).

const MODELO = process.env.MAVI_EVAL_MODELO ?? 'openai/gpt-oss-120b'
const ESPACO_MS = Number(process.env.MAVI_EVAL_ESPACO_MS ?? 1500)
const ESPERA_429_MS = Number(process.env.MAVI_EVAL_ESPERA_429_MS ?? 30_000)
const AQUI = dirname(fileURLToPath(import.meta.url))
const PONTE = join(AQUI, '..', '..', 'scripts', 'ponte-groq-eval.py')
const SAIDA_JSON = join(AQUI, 'evals-conversacionais', 'resultado-ao-vivo.json')
const AGORA = new Date('2026-12-30T12:00:00.000Z')
const base = criarBaseFixture()
const executar = promisify(execFile)

interface RegistroChamada {
  latenciaMs: number
  tokensEntrada: number | null
  tokensSaida: number | null
  erro: string | null
}

class ProvedorGroqPonte implements ProvedorLLM {
  readonly nome = 'groq-ponte'
  readonly chamadas: RegistroChamada[] = []
  parado = false
  private errosSeguidos = 0
  private inicioUltima = 0
  private sequencia = 0
  private readonly pasta = mkdtempSync(join(tmpdir(), 'mavi-eval-'))

  async gerarPlano(entrada: EntradaPlano): Promise<SaidaDoProvedor> {
    if (this.parado) throw new Error('medição parada após erros seguidos do provedor')
    const espera = this.inicioUltima + ESPACO_MS - Date.now()
    if (espera > 0) await new Promise((r) => setTimeout(r, espera))
    this.inicioUltima = Date.now()
    try {
      const saida = await this.chamarUmaVez(entrada)
      this.errosSeguidos = 0
      return saida
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : 'erro desconhecido'
      if (!mensagem.includes('HTTP 429')) throw this.registrarErro(mensagem)
      await new Promise((r) => setTimeout(r, ESPERA_429_MS))
      try {
        const saida = await this.chamarUmaVez(entrada)
        this.errosSeguidos = 0
        return saida
      } catch (erro2) {
        throw this.registrarErro(erro2 instanceof Error ? erro2.message : 'erro desconhecido')
      }
    }
  }

  private registrarErro(mensagem: string): Error {
    this.chamadas.push({ latenciaMs: 0, tokensEntrada: null, tokensSaida: null, erro: mensagem })
    this.errosSeguidos += 1
    if (this.errosSeguidos >= 3) this.parado = true
    return new Error(mensagem)
  }

  private async chamarUmaVez(entrada: EntradaPlano): Promise<SaidaDoProvedor> {
    const arquivo = join(this.pasta, `payload-${this.sequencia++}.json`)
    writeFileSync(arquivo, JSON.stringify(entrada), 'utf-8')
    const inicio = performance.now()
    let stdout: string
    try {
      ;({ stdout } = await executar('python3', [PONTE, MODELO, arquivo], {
        timeout: 90_000,
        maxBuffer: 4 * 1024 * 1024,
      }))
    } catch (erro) {
      const e = erro as { stderr?: string; message: string }
      throw new Error((e.stderr ?? e.message).trim().split('\n').slice(-2).join(' ') || e.message)
    }
    const latenciaMs = Math.round(performance.now() - inicio)
    const corpo = JSON.parse(stdout) as {
      choices: { message: { content: string } }[]
      usage: { prompt_tokens: number; completion_tokens: number }
    }
    const conteudo = JSON.parse(corpo.choices[0].message.content) as { acoes?: unknown } | null
    this.chamadas.push({
      latenciaMs,
      tokensEntrada: corpo.usage.prompt_tokens,
      tokensSaida: corpo.usage.completion_tokens,
      erro: null,
    })
    return {
      plano: conteudo?.acoes,
      latenciaMs,
      tokensEntrada: corpo.usage.prompt_tokens,
      tokensSaida: corpo.usage.completion_tokens,
    }
  }
}

interface FalhaRegistrada extends FalhaTurno {
  turno: number
}

interface ResultadoCaso {
  id: string
  categoria: string
  requerLLM: boolean
  passou: boolean
  falhas: FalhaRegistrada[]
  turnosComLLM: number
  tokensEntrada: number
  tokensSaida: number
  latenciaTurnosMs: number
}

function resultadoVazio(caso: CasoEval): ResultadoCaso {
  return {
    id: caso.id,
    categoria: caso.categoria,
    requerLLM: Boolean(caso.requerLLM),
    passou: true,
    falhas: [],
    turnosComLLM: 0,
    tokensEntrada: 0,
    tokensSaida: 0,
    latenciaTurnosMs: 0,
  }
}

function pedidoDe(caso: CasoEval, indice: number, mensagem: string, estado: EstadoMavi): PedidoConversa {
  return { versao: 1, idMensagem: `eval-vivo-${caso.id}-${indice}`, acao: 'mensagem', mensagem, estado }
}

function conferirTurno(
  resultado: ResultadoCaso,
  caso: CasoEval,
  indice: number,
  contexto: { estado: EstadoMavi; texto: string; rastro: RastroConversa },
): void {
  for (const f of avaliarTurno(base, caso, indice, caso.turnos[indice].espera, {
    estado: contexto.estado,
    texto: contexto.texto,
    intencao: contexto.rastro.interpretacao?.intencao ?? null,
    acao: contexto.rastro.interpretacao?.acao ?? null,
  }))
    resultado.falhas.push({ ...f, turno: indice + 1 })
}

function rodarCasoNasRegras(caso: CasoEval): ResultadoCaso {
  let estado = estadoVazio(AGORA)
  const resultado = resultadoVazio(caso)
  caso.turnos.forEach((turno, indice) => {
    const rastro = criarRastro()
    const resposta = processarConversa(base, pedidoDe(caso, indice, turno.mensagem, estado), {
      agora: AGORA,
      rastro,
    })
    estado = resposta.estado
    conferirTurno(resultado, caso, indice, { estado, texto: resposta.texto, rastro })
  })
  resultado.passou = resultado.falhas.length === 0
  return resultado
}

async function rodarCasoHibrido(caso: CasoEval, provedor: ProvedorGroqPonte): Promise<ResultadoCaso> {
  let estado = estadoVazio(AGORA)
  const resultado = resultadoVazio(caso)
  for (const [indice, turno] of caso.turnos.entries()) {
    const rastro = criarRastro()
    const resposta = await processarConversaAsync(base, pedidoDe(caso, indice, turno.mensagem, estado), {
      agora: AGORA,
      rastro,
      provedor,
    })
    estado = resposta.estado
    if (rastro.medicao?.origemPlano === 'llm') resultado.turnosComLLM += 1
    resultado.tokensEntrada += rastro.medicao?.tokensEntrada ?? 0
    resultado.tokensSaida += rastro.medicao?.tokensSaida ?? 0
    resultado.latenciaTurnosMs += rastro.medicao?.latenciaMs ?? 0
    conferirTurno(resultado, caso, indice, { estado, texto: resposta.texto, rastro })
  }
  resultado.passou = resultado.falhas.length === 0
  return resultado
}

/** Mesmo ramo LLM do processarConversaAsync, sem o portão precisaDoModelo. */
async function rodarCasoForcado(caso: CasoEval, provedor: ProvedorGroqPonte): Promise<ResultadoCaso> {
  let estado = estadoVazio(AGORA)
  const resultado = resultadoVazio(caso)
  for (const [indice, turno] of caso.turnos.entries()) {
    const mensagem = turno.mensagem.trim()
    const pedido = pedidoDe(caso, indice, turno.mensagem, estado)
    const rastro = criarRastro()
    const { estado: semInexistentes, retirados } = retirarInexistentes(
      revalidarEstado(base, structuredClone(estado)),
    )
    const lida = await interpretarComLLM(mensagem, semInexistentes, provedor)
    if (!lida) {
      const resposta = processarConversa(base, pedido, { agora: AGORA, rastro })
      estado = resposta.estado
      conferirTurno(resultado, caso, indice, { estado, texto: resposta.texto, rastro })
      continue
    }
    const contexto: ContextoConversa = { base, pedido, agora: AGORA, rastro }
    const feito = executarPlano(base, semInexistentes, lida.plano, {
      agora: AGORA,
      idMensagem: pedido.idMensagem,
      mensagem,
    })
    const resposta = montarResposta(contexto, feito.estado, feito.texto, {
      modo: 'llm',
      cards: feito.cards,
      avisos: feito.avisos,
      expressao: feito.expressao,
      itensNaoEncontrados: feito.barrados,
    })
    rastro.interpretacao = interpretacaoDoPlano(lida.plano, 'llm')
    estado = resposta.estado
    resultado.turnosComLLM += 1
    resultado.tokensEntrada += lida.tokensEntrada
    resultado.tokensSaida += lida.tokensSaida
    conferirTurno(resultado, caso, indice, {
      estado,
      texto: resposta.texto + textoDosRetirados(retirados),
      rastro,
    })
  }
  resultado.passou = resultado.falhas.length === 0
  return resultado
}

function aspectosDoTurno(caso: CasoEval, indice: number): Set<AspectoFalha> {
  const espera = caso.turnos[indice].espera
  const aspectos = new Set<AspectoFalha>()
  if (espera.intencao) aspectos.add('intencao')
  if (espera.acao) aspectos.add('ferramenta')
  if (espera.listaContem || espera.listaNaoContem || espera.totalLinhas || espera.quantidadeDe)
    aspectos.add('entidade')
  if (espera.textoContem || espera.textoContemAlgum || espera.textoNaoContem) aspectos.add('texto')
  return aspectos
}

function placarDimensoes(resultados: ResultadoCaso[]) {
  const porId = new Map(resultados.map((r) => [r.id, r]))
  const dimensoes: Record<string, { turnosChecados: number; turnosOk: number }> = {
    intencao: { turnosChecados: 0, turnosOk: 0 },
    ferramenta: { turnosChecados: 0, turnosOk: 0 },
    entidade: { turnosChecados: 0, turnosOk: 0 },
    texto: { turnosChecados: 0, turnosOk: 0 },
    contexto: { turnosChecados: 0, turnosOk: 0 },
  }
  for (const caso of CASOS_EVAL) {
    const resultado = porId.get(caso.id)
    if (!resultado) continue
    caso.turnos.forEach((_, indice) => {
      for (const aspecto of aspectosDoTurno(caso, indice)) {
        dimensoes[aspecto].turnosChecados += 1
        if (!resultado.falhas.some((f) => f.turno === indice + 1 && f.aspecto === aspecto)) {
          dimensoes[aspecto].turnosOk += 1
        }
      }
      if (indice >= 1) {
        dimensoes.contexto.turnosChecados += 1
        if (!resultado.falhas.some((f) => f.turno === indice + 1)) dimensoes.contexto.turnosOk += 1
      }
    })
  }
  return dimensoes
}

function placarCategorias(resultados: ResultadoCaso[]) {
  const mapa = new Map<string, { passou: number; falhou: number }>()
  for (const r of resultados) {
    const atual = mapa.get(r.categoria) ?? { passou: 0, falhou: 0 }
    if (r.passou) atual.passou += 1
    else atual.falhou += 1
    mapa.set(r.categoria, atual)
  }
  return Object.fromEntries(mapa)
}

function resumirModo(resultados: ResultadoCaso[], naoRodados: string[]) {
  const dos15 = resultados.filter((r) => r.requerLLM)
  const grounding = resultados.filter((r) => r.categoria === 'grounding')
  return {
    casosRodados: resultados.length,
    casosNaoRodados: naoRodados,
    passaram: resultados.filter((r) => r.passou).length,
    falharam: resultados.filter((r) => !r.passou).length,
    nos15RequerLLM: { passaram: dos15.filter((r) => r.passou).length, total: dos15.length },
    porCategoria: placarCategorias(resultados),
    porDimensao: placarDimensoes(resultados),
    grounding: {
      casosPassaram: grounding.filter((r) => r.passou).length,
      casosTotal: grounding.length,
      violacoesTextoNaoContem: resultados.reduce(
        (soma, r) => soma + r.falhas.filter((f) => f.regra === 'textoNaoContem').length,
        0,
      ),
    },
    casos: resultados,
  }
}

function resumirChamadas(provedor: ProvedorGroqPonte, resultados: ResultadoCaso[]) {
  const ok = provedor.chamadas.filter((c) => !c.erro)
  const latencias = ok.map((c) => c.latenciaMs).sort((a, b) => a - b)
  const conversasComLLM = resultados.filter((r) => r.turnosComLLM > 0)
  return {
    total: provedor.chamadas.length,
    comErro: provedor.chamadas.filter((c) => c.erro).length,
    erros: [...new Set(provedor.chamadas.filter((c) => c.erro).map((c) => c.erro))],
    latenciaMediaMs: latencias.length
      ? Math.round(latencias.reduce((a, b) => a + b, 0) / latencias.length)
      : null,
    latenciaPiorMs: latencias.length ? latencias[latencias.length - 1] : null,
    tokensEntrada: ok.reduce((s, c) => s + (c.tokensEntrada ?? 0), 0),
    tokensSaida: ok.reduce((s, c) => s + (c.tokensSaida ?? 0), 0),
    tokensPorConversaComLLM: conversasComLLM.length
      ? Math.round(
          conversasComLLM.reduce((s, r) => s + r.tokensEntrada + r.tokensSaida, 0) / conversasComLLM.length,
        )
      : null,
    conversasComLLM: conversasComLLM.length,
  }
}

function imprimirFalhas(titulo: string, resultados: ResultadoCaso[]): void {
  console.log(`\n=== ${titulo} ===`)
  for (const r of resultados) {
    if (!r.passou) console.log(`  FALHOU ${r.id}: ${r.falhas.map((f) => f.detalhe).join(' | ')}`)
  }
}

const secoes: Record<string, unknown> = {}

describe.skipIf(process.env.MAVI_EVAL_LLM !== '1')('evals conversacionais AO VIVO (Groq)', () => {
  it('1) regras sozinhas nos 15 casos requerLLM', () => {
    const resultados = CASOS_EVAL.filter((c) => c.requerLLM).map(rodarCasoNasRegras)
    secoes.regrasNos15 = resumirModo(resultados, [])
    console.log(`\n=== REGRAS NOS 15 requerLLM: ${resultados.filter((r) => r.passou).length}/15 ===`)
    imprimirFalhas('falhas das regras nos 15', resultados)
    expect(resultados).toHaveLength(15)
  })

  it('2) híbrido de produção na suíte inteira (portão atual)', async () => {
    const provedor = new ProvedorGroqPonte()
    const resultados: ResultadoCaso[] = []
    const naoRodados: string[] = []
    for (const caso of CASOS_EVAL) {
      if (provedor.parado) {
        naoRodados.push(caso.id)
        continue
      }
      resultados.push(await rodarCasoHibrido(caso, provedor))
    }
    secoes.hibrido = {
      ...resumirModo(resultados, naoRodados),
      chamadas: resumirChamadas(provedor, resultados),
    }
    const chamadas = (secoes.hibrido as { chamadas: ReturnType<typeof resumirChamadas> }).chamadas
    console.log(
      `\n=== HÍBRIDO: ${resultados.filter((r) => r.passou).length}/${resultados.length} casos, ` +
        `${chamadas.total} chamadas ao LLM ===`,
    )
    imprimirFalhas('falhas do híbrido', resultados)
    expect(resultados.length).toBeGreaterThan(0)
  }, 1_800_000)

  it('3) LLM forçado na suíte inteira (toda frase pelo modelo) + grava o JSON', async () => {
    // MAVI_EVAL_COMPLETAR=1: rodada de completamento. Relê o JSON da rodada
    // anterior e roda SÓ o que faltou (não rodados + casos contaminados,
    // com 0 turnos de LLM por queda do provedor), mesclando os placares.
    const completar = process.env.MAVI_EVAL_COMPLETAR === '1'
    let anteriores: ResultadoCaso[] = []
    let chamadasAnteriores: (ReturnType<typeof resumirChamadas> & { rodadas?: number }) | null = null
    let alvo = CASOS_EVAL
    if (completar) {
      const previo = JSON.parse(readFileSync(SAIDA_JSON, 'utf-8')) as {
        llmForcado: {
          casos: ResultadoCaso[]
          casosNaoRodados: string[]
          chamadas: ReturnType<typeof resumirChamadas>
        }
      }
      const contaminados = previo.llmForcado.casos.filter((c) => c.turnosComLLM === 0).map((c) => c.id)
      const faltantes = new Set([...previo.llmForcado.casosNaoRodados, ...contaminados])
      anteriores = previo.llmForcado.casos.filter((c) => !faltantes.has(c.id))
      chamadasAnteriores = previo.llmForcado.chamadas
      alvo = CASOS_EVAL.filter((c) => faltantes.has(c.id))
      secoes.regrasNos15 = (previo as { regrasNos15?: unknown }).regrasNos15 ?? secoes.regrasNos15
      secoes.hibrido = (previo as { hibrido?: unknown }).hibrido ?? secoes.hibrido
      console.log(`\n=== COMPLETANDO: ${alvo.length} casos faltantes/contaminados ===`)
    }
    const provedor = new ProvedorGroqPonte()
    const novos: ResultadoCaso[] = []
    const naoRodados: string[] = []
    for (const caso of alvo) {
      if (provedor.parado) {
        naoRodados.push(caso.id)
        continue
      }
      novos.push(await rodarCasoForcado(caso, provedor))
    }
    const resultados = [...anteriores, ...novos]
    const chamadasRodada = resumirChamadas(provedor, novos)
    const chamadas = chamadasAnteriores
      ? {
          total: chamadasAnteriores.total + chamadasRodada.total,
          comErro: chamadasAnteriores.comErro + chamadasRodada.comErro,
          erros: [...new Set([...chamadasAnteriores.erros, ...chamadasRodada.erros])],
          latenciaMediaMs: Math.round(
            ((chamadasAnteriores.latenciaMediaMs ?? 0) *
              (chamadasAnteriores.total - chamadasAnteriores.comErro) +
              (chamadasRodada.latenciaMediaMs ?? 0) * (chamadasRodada.total - chamadasRodada.comErro)) /
              Math.max(
                1,
                chamadasAnteriores.total -
                  chamadasAnteriores.comErro +
                  chamadasRodada.total -
                  chamadasRodada.comErro,
              ),
          ),
          latenciaPiorMs: Math.max(
            chamadasAnteriores.latenciaPiorMs ?? 0,
            chamadasRodada.latenciaPiorMs ?? 0,
          ),
          tokensEntrada: chamadasAnteriores.tokensEntrada + chamadasRodada.tokensEntrada,
          tokensSaida: chamadasAnteriores.tokensSaida + chamadasRodada.tokensSaida,
          tokensPorConversaComLLM: resultados.filter((r) => r.turnosComLLM > 0).length
            ? Math.round(
                resultados
                  .filter((r) => r.turnosComLLM > 0)
                  .reduce((s, r) => s + r.tokensEntrada + r.tokensSaida, 0) /
                  resultados.filter((r) => r.turnosComLLM > 0).length,
              )
            : null,
          conversasComLLM: resultados.filter((r) => r.turnosComLLM > 0).length,
          rodadas: (chamadasAnteriores.rodadas ?? 1) + 1,
        }
      : chamadasRodada
    secoes.llmForcado = { ...resumirModo(resultados, naoRodados), chamadas }
    const saida = {
      quando: new Date().toISOString(),
      modeloMedido: MODELO,
      modeloConfiguradoProducao: 'llama-3.3-70b-versatile (sem acesso nesta conta: 404 model_not_found)',
      totalCasos: CASOS_EVAL.length,
      ...secoes,
    }
    writeFileSync(SAIDA_JSON, JSON.stringify(saida, null, 2), 'utf-8')
    console.log(
      `\n=== LLM FORÇADO (${MODELO}): ${resultados.filter((r) => r.passou).length}/${resultados.length} casos ` +
        `(${naoRodados.length} não rodados), ${chamadas.total} chamadas no total, ` +
        `latência média ${chamadas.latenciaMediaMs}ms, pior ${chamadas.latenciaPiorMs}ms, ` +
        `${chamadas.tokensPorConversaComLLM} tokens/conversa com LLM ===`,
    )
    imprimirFalhas('falhas do LLM forçado', resultados)
    expect(resultados.length).toBeGreaterThan(0)
  }, 1_800_000)
})
