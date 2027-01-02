import { beforeEach, describe, expect, it } from 'vitest'
import type { Equivalente } from './equivalente'
import { converterListaParaComparar } from './lista-para-comparar'
import { mesclarLinhasDaMavi } from './mesclar-linhas-da-mavi'
import {
  atualizarItensDaListaNoStore,
  atualizarListaNoStore,
  criarListaNoStore,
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
    setor: 'geral',
    pego: false,
    precoGondola: null,
    modoPreco: 'unitario',
    ...extra,
  }
}

const NADA = new Set<string>()

describe('linhas da Mavi na lista em exibição', () => {
  it('acrescenta a linha nova e não toca no que a pessoa já tinha', () => {
    const manual = item('pao', { precoGondola: 9, pego: true })
    const itens = mesclarLinhasDaMavi([manual], {
      itensDaMavi: [item('mavi-leite')],
      mudados: new Set(['mavi-leite']),
      removidos: NADA,
    })
    expect(itens).toEqual([manual, item('mavi-leite')])
  })

  it('linha que a resposta não mudou mantém nome, categoria e quantidade editados', () => {
    const editada = item('mavi-leite', { nome: 'Leite do sítio', setor: 'frios', quantidade: 4 })
    const itens = mesclarLinhasDaMavi([editada], {
      itensDaMavi: [item('mavi-leite')],
      mudados: NADA,
      removidos: NADA,
    })
    expect(itens).toEqual([editada])
  })

  it('linha alterada pela conversa muda quantidade e preserva pego, preço e categoria', () => {
    const [linha] = mesclarLinhasDaMavi(
      [item('mavi-leite', { pego: true, precoGondola: 5, setor: 'frios' })],
      {
        itensDaMavi: [item('mavi-leite', { quantidade: 3, setor: 'mercearia' })],
        mudados: new Set(['mavi-leite']),
        removidos: NADA,
      },
    )
    expect(linha).toMatchObject({ quantidade: 3, pego: true, precoGondola: 5, setor: 'frios' })
  })

  it('remove só a linha tirada pela conversa', () => {
    const itens = mesclarLinhasDaMavi([item('pao'), item('mavi-leite'), item('mavi-sal')], {
      itensDaMavi: [item('mavi-sal')],
      mudados: NADA,
      removidos: new Set(['mavi-leite']),
    })
    expect(itens.map((i) => i.id)).toEqual(['pao', 'mavi-sal'])
  })

  it('item já digitado à mão soma na mesma linha', () => {
    const itens = mesclarLinhasDaMavi([item('x', { nome: 'Leite 1 L', quantidade: 2 })], {
      itensDaMavi: [item('mavi-leite', { nome: 'leite 1l', quantidade: 3 })],
      mudados: new Set(['mavi-leite']),
      removidos: NADA,
    })
    expect(itens).toHaveLength(1)
    expect(itens[0]).toMatchObject({ id: 'mavi-leite', nome: 'Leite 1 L', quantidade: 5 })
  })
})

describe('store', () => {
  beforeEach(() => recarregarEstadoDoStorage())

  it('mudar outra lista não troca a ativa', () => {
    const primeira = obterEstadoCliente().listaAtivaId
    const nova = criarListaNoStore('Feira')
    atualizarItensDaListaNoStore(primeira, () => [item('pao')])
    expect(obterEstadoCliente().listaAtivaId).toBe(nova?.id)
    expect(obterEstadoCliente().listas.find((l) => l.id === primeira)?.itens).toHaveLength(1)
  })

  it('linha de outra conversa levada para a Lista da Mavi sobrevive à resposta seguinte', () => {
    atualizarListaNoStore(() => [item('mavi-antigo')])
    sincronizarListaMaviNoStore([item('mavi-1')], { tornarAtual: true })
    sincronizarListaMaviNoStore([item('mavi-1'), item('mavi-2')], { tornarAtual: true })
    const { listaAtivaId, itens } = obterEstadoCliente()
    expect(listaAtivaId).toBe(ID_LISTA_MAVI)
    expect(itens.map((i) => i.nome)).toEqual(['mavi-antigo', 'mavi-1', 'mavi-2'])
  })
})

describe('lista ativa na comparação', () => {
  const pareador = {
    achar: ({ nome }: Pick<ItemListaGenerica, 'nome'>): Equivalente | null =>
      nome === 'desconhecido' ? null : { produtoId: `p-${nome}`, nome, tamanho: null },
  }

  it('leva manual e pego, soma repetido e avisa o que ficou de fora', () => {
    const { cesta, semEquivalente } = converterListaParaComparar(
      [
        item('a', { nome: 'arroz', quantidade: 2 }),
        item('b', { nome: 'arroz', pego: true }),
        item('desconhecido'),
      ],
      pareador,
    )
    expect(cesta).toEqual([{ productId: 'p-arroz', qtd: 3 }])
    expect(semEquivalente).toEqual(['desconhecido'])
  })
})
