import { describe, expect, it } from 'vitest'
import { criarTravaDeRajada, JANELA_RAJADA_MS } from './trava-de-rajada'

const INICIO = 1_000_000

describe('trava de rajada', () => {
  it('a janela padrão é de 1 segundo', () => {
    expect(JANELA_RAJADA_MS).toBe(1000)
  })

  it('ignora a operação idêntica dentro da janela', () => {
    const trava = criarTravaDeRajada()
    expect(trava.permitir('remover:l1', INICIO)).toBe(true)
    expect(trava.permitir('remover:l1', INICIO + JANELA_RAJADA_MS - 1)).toBe(false)
  })

  it('libera a operação idêntica fora da janela, mesmo com cliques barrados no meio', () => {
    const trava = criarTravaDeRajada()
    trava.permitir('remover:l1', INICIO)
    trava.permitir('remover:l1', INICIO + 900)
    expect(trava.permitir('remover:l1', INICIO + JANELA_RAJADA_MS)).toBe(true)
  })

  it('não segura operação diferente: + e − seguidos passam', () => {
    const trava = criarTravaDeRajada()
    expect(trava.permitir('quantidade:l1:2', INICIO)).toBe(true)
    expect(trava.permitir('quantidade:l1:1', INICIO + 1)).toBe(true)
    expect(trava.permitir('quantidade:l1:2', INICIO + 2)).toBe(true)
  })
})
