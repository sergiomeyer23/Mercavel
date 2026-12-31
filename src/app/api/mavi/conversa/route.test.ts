import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { estadoVazio, type RespostaConversa } from '../../../../mavi/contratos'

// Nada de rede: o cliente Supabase é falso e `after` guarda a tarefa, para o
// teste provar que a resposta sai antes de a gravação rodar.
const { inserir, criarCliente, tarefas, agendar } = vi.hoisted(() => {
  const tarefas: (() => Promise<void>)[] = []
  return {
    tarefas,
    inserir: vi.fn(),
    criarCliente: vi.fn(),
    agendar: vi.fn((tarefa: () => Promise<void>) => void tarefas.push(tarefa)),
  }
})

vi.mock('@supabase/supabase-js', () => ({ createClient: criarCliente }))
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: agendar,
}))
vi.mock('../../../../mavi/base-servidor', async () => {
  const { criarBaseFixture } = await import('../../../../mavi/fixtures')
  const base = criarBaseFixture()
  return { baseMaviNoServidor: () => base }
})

const SESSAO = '3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b'
let erroNoConsole: ReturnType<typeof vi.spyOn>

async function conversar(parcial: Record<string, unknown> = {}) {
  const { POST } = await import('./route')
  const resposta = await POST(
    new NextRequest('http://localhost/api/mavi/conversa', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        versao: 1,
        idMensagem: 'm1',
        sessaoId: SESSAO,
        acao: 'mensagem',
        mensagem: 'feijão carioca 1kg',
        estado: estadoVazio(new Date('2026-12-31T12:00:00.000Z')),
        ...parcial,
      }),
    }),
  )
  return { status: resposta.status, corpo: (await resposta.json()) as RespostaConversa }
}

async function rodarTarefas() {
  for (const tarefa of tarefas.splice(0)) await tarefa()
}

function esperarRespostaNormal({ status, corpo }: Awaited<ReturnType<typeof conversar>>) {
  expect(status).toBe(200)
  expect(corpo.modo).toBe('deterministico')
  expect(corpo.estado.linhas.map((l) => l.pedido.termo)).toEqual(['feijao carioca'])
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://exemplo.invalid')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'chave-publicavel-de-teste')
  vi.stubEnv('MAVI_ATIVA', '1')
  erroNoConsole = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  inserir.mockReset().mockResolvedValue({ error: null })
  criarCliente.mockReset().mockReturnValue({
    from: (tabela: string) => ({
      insert: (linha: unknown) => ({ abortSignal: (sinal: AbortSignal) => inserir(tabela, linha, sinal) }),
    }),
  })
  agendar.mockClear()
  tarefas.length = 0
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  erroNoConsole.mockRestore()
})

describe('POST /api/mavi/conversa: registro', () => {
  it('responde primeiro e grava o registro depois', async () => {
    esperarRespostaNormal(await conversar())
    expect(inserir).not.toHaveBeenCalled()

    await rodarTarefas()
    expect(inserir).toHaveBeenCalledTimes(1)
    const [tabela, linha] = inserir.mock.calls[0]
    expect(tabela).toBe('mavi_conversas')
    expect(linha).toMatchObject({
      sessao_id: SESSAO,
      mensagem: 'feijão carioca 1kg',
      intencao: 'pedido_produto',
      desfecho: { entraram: [{ produto_id: 'tipo~feijao-carioca~1000g' }] },
    })
    expect(erroNoConsole).not.toHaveBeenCalled()
  })

  it('manda só as colunas combinadas: nada de IP, navegador ou data do cliente', async () => {
    await conversar()
    await rodarTarefas()
    expect(Object.keys(inserir.mock.calls[0][1]).sort()).toEqual([
      'desfecho',
      'intencao',
      'interpretacao',
      'mensagem',
      'sessao_id',
      'versao_base',
      'versao_motor',
    ])
  })

  it('sem sessaoId a conversa funciona e o registro fica com null', async () => {
    esperarRespostaNormal(await conversar({ sessaoId: undefined }))
    await rodarTarefas()
    expect(inserir.mock.calls[0][1].sessao_id).toBeNull()
  })

  it('Supabase não configurado: resposta normal e erro só no console', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
    esperarRespostaNormal(await conversar())
    await expect(rodarTarefas()).resolves.toBeUndefined()
    expect(criarCliente).not.toHaveBeenCalled()
    expect(erroNoConsole).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['rede caída', () => inserir.mockRejectedValue(new Error('fetch failed'))],
    ['inserção recusada', () => inserir.mockResolvedValue({ error: { code: '42501', message: 'rls' } })],
    [
      'cliente que não monta',
      () =>
        criarCliente.mockImplementation(() => {
          throw new Error('Invalid supabaseUrl')
        }),
    ],
  ])('%s: resposta normal e erro só no console', async (_caso, quebrar) => {
    quebrar()
    esperarRespostaNormal(await conversar())
    await expect(rodarTarefas()).resolves.toBeUndefined()
    expect(erroNoConsole).toHaveBeenCalledTimes(1)
    // o log do servidor não pode virar uma segunda cópia da conversa
    expect(JSON.stringify(erroNoConsole.mock.calls)).not.toContain('carioca')
  })

  it('agendamento que falha não vira 503', async () => {
    agendar.mockImplementationOnce(() => {
      throw new Error('fora do escopo da requisição')
    })
    esperarRespostaNormal(await conversar())
    expect(erroNoConsole).toHaveBeenCalledTimes(1)
  })

  it('Supabase pendurado é abortado em 2 segundos', async () => {
    inserir.mockImplementation(
      (_tabela: string, _linha: unknown, sinal: AbortSignal) =>
        new Promise((_resolver, rejeitar) => {
          sinal.addEventListener('abort', () => rejeitar(new Error('abortado')))
        }),
    )
    esperarRespostaNormal(await conversar())
    vi.useFakeTimers()
    const gravacao = rodarTarefas()
    await vi.advanceTimersByTimeAsync(1999)
    expect(erroNoConsole).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await gravacao
    expect(erroNoConsole).toHaveBeenCalledTimes(1)
  })

  it('mensagem idêntica em rajada responde sempre e grava uma vez só', async () => {
    esperarRespostaNormal(await conversar())
    esperarRespostaNormal(await conversar({ idMensagem: 'm2' }))
    await rodarTarefas()
    expect(inserir).toHaveBeenCalledTimes(1)

    await conversar({ idMensagem: 'm3', mensagem: 'arroz 5kg' })
    await rodarTarefas()
    expect(inserir).toHaveBeenCalledTimes(2)
  })

  it('kill switch: modo manual responde e nada é gravado', async () => {
    vi.stubEnv('MAVI_ATIVA', '0')
    const { status, corpo } = await conversar()
    expect([status, corpo.modo]).toEqual([200, 'manual'])
    await rodarTarefas()
    expect(inserir).not.toHaveBeenCalled()
  })
})
