import { describe, expect, it } from 'vitest'
import { itensParaListaCompras } from '../../mavi/cliente'
import { estadoVazio } from '../../mavi/contratos'
import type { EstadoMavi, LinhaCard } from '../../mavi/contratos'
import { conciliarComLista, idItemDaLinha } from './conciliar-lista'
import { saudacaoDaMavi, textoContinuarLista, textoListaSalva, tituloDoCupom } from './textos-painel'

function cardDaLinha(linhaId: string, quantidadeCompra: number): LinhaCard {
  return {
    linhaId,
    textoOriginal: linhaId,
    rotulo: linhaId,
    quantidadeCompra,
    unidadeCompra: 'un',
    estado: 'resolvido',
    produtoId: linhaId,
    padraoEscolhido: false,
    opcoes: [],
    menorOferta: null,
    ofertasPorKg: [],
    entraNoTotal: true,
    motivoForaDoTotal: null,
  }
}

function estadoCom(linhaIds: string[]): EstadoMavi {
  return {
    ...estadoVazio(),
    linhas: linhaIds.map((linhaId) => ({
      pedido: {
        linhaId,
        textoOriginal: linhaId,
        termo: linhaId,
        quantidadeCompra: 1,
        unidadeCompra: 'un',
        marca: null,
        tamanhoEmbalagem: null,
        restricoes: [],
        origem: 'manual',
      },
      estado: { tipo: 'resolvido', produtoId: linhaId, generico: false, padraoEscolhido: false },
    })),
  }
}

describe('textos exatos do despacho', () => {
  it('cenários de 2 e de 4 itens', () => {
    expect(saudacaoDaMavi(2)).toBe(
      'Oi! Você tem 2 itens pendentes. Quer continuar essa lista ou começar outra?',
    )
    expect(textoContinuarLista(2)).toBe('Continuar lista: 2 pendentes')
    expect(tituloDoCupom(4)).toBe('Sua lista · 4 itens')
    expect(textoListaSalva(4)).toBe('Lista salva · 4 itens')
  })

  it('singular e lista vazia', () => {
    expect(saudacaoDaMavi(1)).toContain('1 item pendente.')
    expect(tituloDoCupom(1)).toBe('Sua lista · 1 item')
    expect(saudacaoDaMavi(0)).toBe('Oi! Me fala o que você precisa comprar que eu monto sua lista.')
  })
})

describe('conciliarComLista', () => {
  it('usa o mesmo id que a Mavi grava na gôndola', () => {
    const longo = 'x'.repeat(100)
    const ids = itensParaListaCompras([cardDaLinha('a', 1), cardDaLinha(longo, 1)]).map((i) => i.id)
    expect(ids).toEqual([idItemDaLinha('a'), idItemDaLinha(longo)])
  })

  it('tira a linha apagada em /lista e adota a quantidade mudada lá', () => {
    const itens = itensParaListaCompras([cardDaLinha('a', 3)])
    const conciliado = conciliarComLista(estadoCom(['a', 'b']), itens)
    expect(conciliado.linhas.map((l) => [l.pedido.linhaId, l.pedido.quantidadeCompra])).toEqual([['a', 3]])
  })

  it('devolve o mesmo estado quando nada mudou ou quando não há lista salva', () => {
    const estado = estadoCom(['a'])
    expect(conciliarComLista(estado, itensParaListaCompras([cardDaLinha('a', 1)]))).toBe(estado)
    expect(conciliarComLista(estado, undefined)).toBe(estado)
  })
})
