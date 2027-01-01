import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHAVE_SESSAO_MAVI } from './cliente'
import { ehIdDeSessao, lerOuCriarSessao } from './sessao-anonima'

function armazenamentoFalso(inicial: Record<string, string> = {}) {
  const guardado = new Map(Object.entries(inicial))
  return {
    getItem: (chave: string) => guardado.get(chave) ?? null,
    setItem: (chave: string, valor: string) => void guardado.set(chave, valor),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('identificador anônimo da sessão', () => {
  it('cria um UUID na primeira visita e reaproveita nas seguintes', () => {
    const armazenamento = armazenamentoFalso()
    const primeira = lerOuCriarSessao(armazenamento)
    expect(ehIdDeSessao(primeira)).toBe(true)
    expect(lerOuCriarSessao(armazenamento)).toBe(primeira)
  })

  it('troca por UUID o identificador antigo, que levava data e hora', () => {
    const armazenamento = armazenamentoFalso({ [CHAVE_SESSAO_MAVI]: 'mavi-1767182400000-abc123' })
    const sessao = lerOuCriarSessao(armazenamento)
    expect(ehIdDeSessao(sessao)).toBe(true)
    expect(armazenamento.getItem(CHAVE_SESSAO_MAVI)).toBe(sessao)
  })

  it('sem armazenamento, vale só enquanto a página está aberta', () => {
    const bloqueado = () => {
      throw new Error('SecurityError')
    }
    expect(ehIdDeSessao(lerOuCriarSessao({ getItem: bloqueado, setItem: bloqueado }))).toBe(true)
  })

  it('sem randomUUID (página fora de https), ainda gera UUID', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    expect(ehIdDeSessao(lerOuCriarSessao(armazenamentoFalso()))).toBe(true)
  })
})
