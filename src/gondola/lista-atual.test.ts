import { beforeEach, describe, expect, it } from 'vitest'
import { espelharProdutoNaListaAtual, somarProdutoNaLista } from './espelho-comparar'
import { contarPendentesAgora, itensPendentes } from './lista-atual'
import {
  atualizarListaNoStore,
  esvaziarListaMaviNoStore,
  ID_LISTA_MAVI,
  obterEstadoCliente,
  recarregarEstadoDoStorage,
  sincronizarListaMaviNoStore,
} from './store'
import type { ItemListaGenerica } from './tipos'

function item(id: string, extra: Partial<ItemListaGenerica> = {}): ItemListaGenerica {
  return {
    id,
    nome: id,
    quantidade: 1,
    unidade: 'un',
    pego: false,
    precoGondola: null,
    modoPreco: 'unitario',
    ...extra,
  }
}

// Sem localStorage no Node, recarregar devolve a coleção padrão: uma lista "Supermercado" vazia.
beforeEach(() => recarregarEstadoDoStorage())

describe('contador único', () => {
  it('conta linhas não pegas, e não a soma das quantidades', () => {
    const itens = [item('arroz'), item('leite', { quantidade: 2 }), item('cafe', { pego: true })]
    expect(itensPendentes(itens).map((i) => i.id)).toEqual(['arroz', 'leite'])
  })
})

describe('"+ comparar" espelhado na lista atual', () => {
  it('produto novo vira uma linha; repetido soma na mesma linha', () => {
    espelharProdutoNaListaAtual('p1', 'Arroz 5 kg')
    espelharProdutoNaListaAtual('p1', 'Arroz 5 kg')
    espelharProdutoNaListaAtual('p2', 'Leite 1 L')
    expect(contarPendentesAgora()).toBe(2)
    expect(obterEstadoCliente().itens[0]).toMatchObject({ produtoId: 'p1', quantidade: 2, pego: false })
  })

  it('produto já pego volta a ficar pendente com quantidade 1', () => {
    const itens = somarProdutoNaLista([item('a', { produtoId: 'p1', pego: true, quantidade: 3 })], 'p1', 'A', 'x')
    expect(itens).toHaveLength(1)
    expect(itens[0]).toMatchObject({ pego: false, quantidade: 1 })
  })
})

describe('lista da Mavi como lista atual', () => {
  it('abrir o painel não troca a lista atual que já tem itens', () => {
    atualizarListaNoStore(() => [item('pao')])
    sincronizarListaMaviNoStore([item('mavi-1')])
    expect(obterEstadoCliente().listaAtivaId).not.toBe(ID_LISTA_MAVI)
    expect(contarPendentesAgora()).toBe(1)
  })

  it('mexer pela Mavi torna a lista dela atual e leva os pendentes da anterior', () => {
    atualizarListaNoStore(() => [item('pao'), item('sal', { pego: true })])
    const anteriorId = obterEstadoCliente().listaAtivaId
    sincronizarListaMaviNoStore([item('mavi-1')], { tornarAtual: true })
    const depois = obterEstadoCliente()
    expect(depois.listaAtivaId).toBe(ID_LISTA_MAVI)
    expect(depois.itens.map((i) => i.id)).toEqual(['pao', 'mavi-1'])
    expect(depois.listas.find((l) => l.id === anteriorId)?.itens).toHaveLength(2)
  })

  it('preserva o que entrou por "+ comparar" e o "pego" de quem já estava', () => {
    sincronizarListaMaviNoStore([item('mavi-1')], { tornarAtual: true })
    espelharProdutoNaListaAtual('p1', 'Café 500 g')
    atualizarListaNoStore((itens) => itens.map((i) => (i.id === 'mavi-1' ? { ...i, pego: true } : i)))
    sincronizarListaMaviNoStore([item('mavi-1'), item('mavi-2')], { tornarAtual: true })
    const { itens } = obterEstadoCliente()
    expect(itens).toHaveLength(3)
    expect(itens.find((i) => i.id === 'mavi-1')?.pego).toBe(true)
    expect(contarPendentesAgora()).toBe(2)
  })

  it('começar do zero esvazia só a lista da Mavi', () => {
    atualizarListaNoStore(() => [item('pao')])
    const anteriorId = obterEstadoCliente().listaAtivaId
    esvaziarListaMaviNoStore()
    expect(obterEstadoCliente().listaAtivaId).toBe(ID_LISTA_MAVI)
    expect(contarPendentesAgora()).toBe(0)
    expect(obterEstadoCliente().listas.find((l) => l.id === anteriorId)?.itens).toHaveLength(1)
  })
})
