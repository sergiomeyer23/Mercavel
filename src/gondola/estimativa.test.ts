import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { DOZE_ITENS, INDICE_DO_CENARIO } from '../../e2e/apoio-lista-mobile'
import { carregarDados, products } from '../data'
import { tamanhoDe } from '../generico'
import { parsearIndiceBusca } from '../indice-busca'
import { precosDoProduto } from '../utils'
import { embalagensDaLinha } from './equivalente'
import { criarEstimador, lerTamanhoDoIndice, pareadorDoIndice } from './estimativa'
import { converterListaParaComparar, obterPareadorDaBase } from './lista-para-comparar'
import { precoDaLinha, resumirLista } from './lista-mobile-regras'
import type { ItemListaGenerica } from './tipos'

function item(nome: string, extra: Partial<ItemListaGenerica> = {}): ItemListaGenerica {
  return {
    id: nome,
    nome,
    quantidade: 1,
    unidade: 'un',
    pego: false,
    precoGondola: null,
    modoPreco: 'unitario',
    ...extra,
  }
}

const indiceReal = parsearIndiceBusca(
  JSON.parse(readFileSync(new URL('../../public/dados/busca-indice.json', import.meta.url), 'utf8')),
)

describe('cenário de referência do despacho', () => {
  it('fecha em R$ 286,40 com R$ 27,95 pegos', () => {
    const estimador = criarEstimador(parsearIndiceBusca(INDICE_DO_CENARIO))
    const itens = DOZE_ITENS.map(({ id, nome, quantidade, pego = false, precoGondola = null }) =>
      item(nome, { id, quantidade, pego, precoGondola }),
    )
    const resumo = resumirLista(itens, (i) => precoDaLinha(i, estimador.estimar(i)))
    expect(resumo).toMatchObject({ total: 286.4, totalPegos: 27.95, pegos: 1, totalItens: 12, semPreco: 0 })
  })
})

describe('estimativa com a base real', () => {
  const estimador = criarEstimador(indiceReal)
  const pareador = pareadorDoIndice(indiceReal)

  beforeAll(() => carregarDados())

  it('lê o tamanho do índice igual ao da base completa', () => {
    const porId = new Map(indiceReal.itens.map((i) => [i.id, i]))
    const divergentes = products.filter((p) => {
      const noIndice = porId.get(p.id)
      return noIndice && tamanhoDe({ name: p.name, ...lerTamanhoDoIndice(noIndice.unit) }) !== tamanhoDe(p)
    })
    expect(divergentes.map((p) => `${p.name} | ${p.unit}`)).toEqual([])
  })

  it.each([
    'Arroz branco 5 kg',
    'Feijão carioca 1 kg',
    'Café em pó 500 g',
    'Leite integral 1 L',
    'Leite',
    'Detergente 500 ml',
  ])('%s: mesmo produto e mesmo menor preço da comparação, com mercado, fonte e data', (nome) => {
    const estimativa = estimador.estimar(item(nome))
    expect(estimativa).not.toBeNull()
    const { cesta } = converterListaParaComparar([item(nome)], obterPareadorDaBase())
    expect(cesta).toEqual([{ productId: estimativa!.produtoId, qtd: 1 }])
    expect(estimativa!.unitario).toBe(precosDoProduto(cesta[0].productId)[0].price)
    expect(estimativa!.mercadoNome).not.toBe('')
    expect(estimativa!.fonte).toMatch(/\./)
    expect(Number.isNaN(Date.parse(estimativa!.coletadoEm))).toBe(false)
  })

  it('"Leite" é leite, e não leite condensado nem em pó', () => {
    expect(pareador.achar(item('Leite'))?.nome).toMatch(/^Leite integral/)
  })

  it('fresco não vira enlatado, tempero, congelado nem versão especial', () => {
    for (const nome of ['Tomate', 'Cebola', 'Batata', 'Carne moída', 'Pão francês', 'Alho']) {
      expect(pareador.achar(item(nome)), nome).toBeNull()
    }
    expect(pareador.achar(item('Ovos'))?.nome).toMatch(/^Ovos \d+ un$/)
  })

  it('marca digitada não vira "qualquer marca"', () => {
    expect(pareador.achar(item('Coca-Cola 2 L'))?.nome).toMatch(/Coca-Cola/)
    expect(pareador.achar(item('Arroz Prato Fino 5kg'))?.nome).toMatch(/Prato Fino/)
  })

  it('sem equivalente ou com tamanho que a base não tem, não inventa preço', () => {
    for (const nome of ['Aveia fictícia', 'Parafuso sextavado', 'Arroz branco 7 kg', '', '???']) {
      expect(estimador.estimar(item(nome)), nome).toBeNull()
    }
  })

  it('unidade que não converte com segurança fica sem estimativa', () => {
    expect(estimador.estimar(item('Leite integral 1 L', { unidade: 'fardo' }))).toBeNull()
    expect(embalagensDaLinha(1.5, 'kg', '1000g')).toBe(1.5)
    expect(embalagensDaLinha(1, 'kg', '5000g')).toBeNull()
  })

  it('sugere produtos que o próprio pareamento reconhece', () => {
    const sugestoes = estimador.sugerir('arroz')
    expect(sugestoes.length).toBeGreaterThan(0)
    for (const { nome, produtoId } of sugestoes) {
      expect(estimador.estimar(item(nome, { produtoId })), nome).not.toBeNull()
    }
    expect(estimador.sugerir('a')).toEqual([])
  })
})

describe('ponte lista -> comparação', () => {
  beforeAll(() => carregarDados())

  it('leva manuais, editados e pegos; soma repetidos e avisa o que ficou fora', () => {
    const resultado = converterListaParaComparar(
      [
        item('Arroz branco 5 kg', { quantidade: 2 }),
        item('arroz branco 5kg', { id: 'outro', pego: true }),
        item('Açúcar 1 kg', { unidade: 'kg', quantidade: 1.5 }),
        item('Aveia fictícia'),
      ],
      obterPareadorDaBase(),
    )
    expect(resultado.cesta.map((i) => i.qtd)).toEqual([3, 2])
    expect(resultado.semEquivalente).toEqual(['Aveia fictícia'])
    expect(resultado.quantidadeAproximada).toEqual(['Açúcar 1 kg'])
  })
})
