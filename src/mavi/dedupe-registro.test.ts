import { describe, expect, it } from 'vitest'
import { criarDedupadorRegistro, JANELA_DEDUPE_REGISTRO_MS } from './dedupe-registro'
import type { RegistroConversa } from './registro-conversa'

const INICIO = 1_000_000

function registroCom(mensagem: string, sessao_id: string | null = 'sessao-a'): RegistroConversa {
  return {
    sessao_id,
    mensagem,
    intencao: 'pedido_produto',
    interpretacao: {
      origem: 'regras',
      acao: 'montar_lista',
      subtipo: null,
      itens: [],
      alvo_termo: null,
      nova_quantidade: null,
      nova_unidade: null,
      termos_negados: [],
      confianca: null,
    },
    desfecho: { entraram: [], alterados: [], removidos: [], barrados: [], avisos: [], resposta: '' },
    versao_motor: 'teste',
    versao_base: 'teste',
  }
}

describe('dedupe do registro de conversa', () => {
  it('a janela padrão é de 10 segundos', () => {
    expect(JANELA_DEDUPE_REGISTRO_MS).toBe(10_000)
  })

  it('barra a mesma sessão e mensagem dentro da janela', () => {
    const dedupador = criarDedupadorRegistro()
    expect(dedupador.deveGravar(registroCom('leite'), INICIO)).toBe(true)
    expect(dedupador.deveGravar(registroCom('leite'), INICIO + JANELA_DEDUPE_REGISTRO_MS - 1)).toBe(false)
  })

  it('grava de novo depois da janela, mesmo com repetições barradas no meio', () => {
    const dedupador = criarDedupadorRegistro()
    dedupador.deveGravar(registroCom('leite'), INICIO)
    dedupador.deveGravar(registroCom('leite'), INICIO + 9_000)
    expect(dedupador.deveGravar(registroCom('leite'), INICIO + JANELA_DEDUPE_REGISTRO_MS)).toBe(true)
  })

  it('grava a mesma mensagem de outra sessão', () => {
    const dedupador = criarDedupadorRegistro()
    dedupador.deveGravar(registroCom('leite', 'sessao-a'), INICIO)
    expect(dedupador.deveGravar(registroCom('leite', 'sessao-b'), INICIO + 1)).toBe(true)
    expect(dedupador.deveGravar(registroCom('leite', null), INICIO + 2)).toBe(true)
  })

  it('sem sessão, a repetição também é barrada', () => {
    const dedupador = criarDedupadorRegistro()
    dedupador.deveGravar(registroCom('leite', null), INICIO)
    expect(dedupador.deveGravar(registroCom('leite', null), INICIO + 1)).toBe(false)
  })

  it('grava mensagem diferente da mesma sessão', () => {
    const dedupador = criarDedupadorRegistro()
    dedupador.deveGravar(registroCom('leite'), INICIO)
    expect(dedupador.deveGravar(registroCom('café'), INICIO + 1)).toBe(true)
  })

  it('espaços extras contam como a mesma mensagem', () => {
    const dedupador = criarDedupadorRegistro()
    dedupador.deveGravar(registroCom('arroz 5kg'), INICIO)
    expect(dedupador.deveGravar(registroCom('  arroz \n  5kg '), INICIO + 1)).toBe(false)
  })

  it('a poda tira só o que venceu e não quebra as chamadas seguintes', () => {
    const dedupador = criarDedupadorRegistro(100)
    dedupador.deveGravar(registroCom('leite'), INICIO)
    dedupador.deveGravar(registroCom('café'), INICIO + 60)
    expect(dedupador.deveGravar(registroCom('arroz'), INICIO + 120)).toBe(true)
    expect(dedupador.deveGravar(registroCom('café'), INICIO + 130)).toBe(false)
    expect(dedupador.deveGravar(registroCom('leite'), INICIO + 140)).toBe(true)
    expect(dedupador.deveGravar(registroCom('leite'), INICIO + 150)).toBe(false)
  })
})
