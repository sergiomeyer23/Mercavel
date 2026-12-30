import { afterEach, describe, expect, it, vi } from 'vitest'
import { NOMES_EVENTOS, registrarEvento } from './eventos'
import type { RegistroEvento } from './eventos'

describe('registrarEvento', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('exporta os eventos mínimos esperados (home + backup + Mavi sem conteúdo)', () => {
    expect(NOMES_EVENTOS).toEqual([
      'busca_feita',
      'atalho_tocado',
      'produto_adicionado_cesta',
      'compartilhamento_whatsapp',
      'clique_combustivel',
      'clique_farmacia',
      'backup_lista_gerado',
      'backup_lista_previa_aberta',
      'backup_lista_importada',
      'mavi_aberta',
      'mavi_mensagem_enviada',
      'mavi_lista_montada',
      'mavi_opcao_escolhida',
    ])
  })

  it('envia para window.va, buffer local e CustomEvent sem erro', () => {
    const va = vi.fn()
    const dispatchEvent = vi.fn()
    const buffer: RegistroEvento[] = []
    vi.stubGlobal('window', { va, __mercavelEventos: buffer, dispatchEvent })
    vi.stubGlobal(
      'CustomEvent',
      class {
        type: string
        detail: unknown
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type
          this.detail = init?.detail
        }
      },
    )

    registrarEvento('busca_feita', { termo: 'arroz 5kg' })
    registrarEvento('clique_farmacia')

    expect(va).toHaveBeenNthCalledWith(1, 'event', { name: 'busca_feita', data: { termo: 'arroz 5kg' } })
    expect(va).toHaveBeenNthCalledWith(2, 'event', { name: 'clique_farmacia' })
    expect(buffer).toHaveLength(2)
    expect(buffer[0]).toMatchObject({ nome: 'busca_feita', dados: { termo: 'arroz 5kg' } })
    expect(dispatchEvent).toHaveBeenCalledTimes(2)
  })

  it('não quebra no servidor (window indefinido)', () => {
    vi.stubGlobal('window', undefined)
    expect(() => registrarEvento('atalho_tocado', { termo: 'leite' })).not.toThrow()
  })
})
