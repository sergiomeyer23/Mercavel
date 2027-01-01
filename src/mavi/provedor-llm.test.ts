import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa, processarConversaAsync } from './conversa'
import { criarBaseFixture } from './fixtures'
import { interpretarComLLM } from './interpretador'
import {
  criarProvedorDoAmbiente,
  montarPromptPlano,
  ProvedorGroq,
  type EntradaPlano,
  type ProvedorLLM,
} from './provedor-llm'
import { criarRastro } from './rastro-conversa'

const base = criarBaseFixture()
const agora = new Date('2026-12-31T12:00:00.000Z')
const FRASE_DIFICIL = 'meu carro quebrou ontem de manhã'

const pedido = (mensagem: string, estado: EstadoMavi = estadoVazio(agora)): PedidoConversa => ({
  versao: 1,
  idMensagem: 'm1',
  acao: 'mensagem',
  mensagem,
  estado,
})

function provedorFalso(responder: () => unknown) {
  const chamadas: EntradaPlano[] = []
  const provedor: ProvedorLLM = {
    nome: 'falso',
    async gerarPlano(entrada) {
      chamadas.push(entrada)
      return { plano: responder(), latenciaMs: 12, tokensEntrada: 100, tokensSaida: 20 }
    },
  }
  return { provedor, chamadas }
}

const PLANO_VALIDO = [{ tipo: 'adicionar', itens: [{ termo: 'leite', quantidadeCompra: 2 }] }]

beforeEach(() => vi.stubEnv('GROQ_API_KEY', ''))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('provedor do ambiente', () => {
  it('sem chave é null; com chave é o Groq', () => {
    expect(criarProvedorDoAmbiente()).toBeNull()
    vi.stubEnv('GROQ_API_KEY', 'chave-de-teste')
    expect(criarProvedorDoAmbiente()?.nome).toBe('groq')
  })
})

describe('ProvedorGroq', () => {
  const respostaGroq = (conteudo: string) =>
    new Response(
      JSON.stringify({
        choices: [{ message: { content: conteudo } }],
        usage: { prompt_tokens: 50, completion_tokens: 7 },
      }),
    )
  const entrada: EntradaPlano = { sistema: 'regras', usuario: 'dobra isso' }

  it('manda modelo, JSON e chave no cabeçalho, e devolve plano e tokens', async () => {
    const buscar = vi.fn(async (_url: string, _opcoes: RequestInit) => respostaGroq('{"acoes":[{"tipo":"desfazer"}]}'))
    const resultado = await new ProvedorGroq('chave-de-teste', { buscar }).gerarPlano(entrada)
    expect(resultado).toMatchObject({ plano: [{ tipo: 'desfazer' }], tokensEntrada: 50, tokensSaida: 7 })
    const [url, opcoes] = buscar.mock.calls[0]
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions')
    expect(opcoes.headers).toMatchObject({ authorization: 'Bearer chave-de-teste' })
    expect(JSON.parse(String(opcoes.body))).toMatchObject({
      model: 'llama-3.3-70b-versatile',
      response_format: { type: 'json_object' },
      temperature: 0.1,
    })
  })

  it('corta em 8 segundos', async () => {
    vi.useFakeTimers()
    try {
      const pendurado = (_url: string, { signal }: RequestInit) =>
        new Promise<Response>((_resolver, rejeitar) => {
          signal?.addEventListener('abort', () => rejeitar(new Error('abortado')))
        })
      const espera = expect(
        new ProvedorGroq('chave-de-teste', { buscar: pendurado }).gerarPlano(entrada),
      ).rejects.toThrow('abortado')
      await vi.advanceTimersByTimeAsync(8000)
      await espera
    } finally {
      vi.useRealTimers()
    }
  })

  it('erro HTTP e teto diário viram erro, sem nova chamada paga', async () => {
    const falha = vi.fn(async () => new Response('{}', { status: 429 }))
    await expect(new ProvedorGroq('c', { buscar: falha }).gerarPlano(entrada)).rejects.toThrow('429')

    const buscar = vi.fn(async () => respostaGroq('{"acoes":[]}'))
    const limitado = new ProvedorGroq('c', { buscar, tetoDiario: 1 })
    await limitado.gerarPlano(entrada)
    await expect(limitado.gerarPlano(entrada)).rejects.toThrow('teto diário')
    expect(buscar).toHaveBeenCalledTimes(1)
  })
})

describe('prompt do plano', () => {
  it('leva a lista e o catálogo de ações, nunca o texto original da pessoa', () => {
    const estado = processarConversa(base, pedido('2 leites pra dona Maria'), { agora }).estado
    const comLeite = processarConversa(base, pedido('2 leites'), { agora }).estado
    const { sistema, usuario } = montarPromptPlano('dobra isso', comLeite)
    expect(sistema).toContain('mudar_quantidade')
    expect(sistema).toContain('JSON')
    expect(usuario).toContain('"quantidade":2')
    expect(usuario).toContain('dobra isso')
    expect(montarPromptPlano('oi', estado).usuario).not.toContain('textoOriginal')
  })
})

describe('interpretarComLLM', () => {
  it('plano válido volta validado, com os padrões do item', async () => {
    const lida = await interpretarComLLM('dois leites', estadoVazio(agora), provedorFalso(() => PLANO_VALIDO).provedor)
    expect(lida).toMatchObject({
      plano: [{ tipo: 'adicionar', itens: [{ termo: 'leite', quantidadeCompra: 2, unidadeCompra: 'un' }] }],
      tokensEntrada: 100,
    })
  })

  it.each([
    ['ação inventada', () => [{ tipo: 'comprar_agora' }]],
    ['preço inventado', () => [{ tipo: 'buscar', termo: 'leite', preco: 1 }]],
    ['plano vazio', () => []],
    ['texto solto', () => 'claro!'],
    [
      'erro do provedor',
      () => {
        throw new Error('fora do ar')
      },
    ],
  ])('%s vira null', async (_caso, responder) => {
    expect(await interpretarComLLM('x', estadoVazio(agora), provedorFalso(responder).provedor)).toBeNull()
  })
})

describe('processarConversaAsync', () => {
  it('sem chave responde igual à síncrona e não toca na rede', async () => {
    const rede = vi.fn()
    vi.stubGlobal('fetch', rede)
    for (const mensagem of ['2 leites', FRASE_DIFICIL, 'desfaz']) {
      const daAsync = await processarConversaAsync(base, pedido(mensagem), { agora })
      expect(daAsync).toEqual(processarConversa(base, pedido(mensagem), { agora }))
    }
    expect(rede).not.toHaveBeenCalled()
  })

  it('regras com confiança não gastam modelo', async () => {
    const { provedor, chamadas } = provedorFalso(() => PLANO_VALIDO)
    const rastro = criarRastro()
    const resposta = await processarConversaAsync(base, pedido('2 leites'), { agora, provedor, rastro })
    expect(resposta.modo).toBe('deterministico')
    expect(chamadas).toHaveLength(0)
    expect(rastro.medicao).toMatchObject({ origemPlano: 'regras', tokensEntrada: null, tokensSaida: null })
  })

  it('sem entendimento, o plano válido do modelo é executado', async () => {
    const { provedor } = provedorFalso(() => PLANO_VALIDO)
    const rastro = criarRastro()
    const resposta = await processarConversaAsync(base, pedido(FRASE_DIFICIL), { agora, provedor, rastro })
    expect(resposta.modo).toBe('llm')
    expect(resposta.estado.linhas[0].pedido).toMatchObject({ termo: 'leite', quantidadeCompra: 2 })
    expect(rastro.interpretacao).toMatchObject({ origem: 'llm', acao: 'adicionar' })
    expect(rastro.medicao).toMatchObject({ origemPlano: 'llm', tokensEntrada: 100, tokensSaida: 20 })
    expect(rastro.medicao?.latenciaMs).toBeGreaterThanOrEqual(0)
  })

  it('plano inválido cai na resposta das regras', async () => {
    const { provedor } = provedorFalso(() => [{ tipo: 'comprar_agora' }])
    const rastro = criarRastro()
    const resposta = await processarConversaAsync(base, pedido(FRASE_DIFICIL), { agora, provedor, rastro })
    expect(resposta).toEqual(processarConversa(base, pedido(FRASE_DIFICIL), { agora }))
    expect(rastro.interpretacao?.origem).toBe('regras')
    expect(rastro.medicao?.origemPlano).toBe('fallback')
  })
})
