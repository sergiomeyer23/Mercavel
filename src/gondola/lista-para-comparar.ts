// Ponte lista -> comparação: a comparação só entende { productId, qtd inteira }, então a lista ativa
// inteira (itens manuais, editados e pegos) é convertida aqui antes de abrir o fluxo.

import type { ItemCesta } from '../context/BasketContext'
import { acharProduto, products } from '../data'
import { precosDoProduto } from '../utils'
import { criarPareador, embalagensDaLinha } from './equivalente'
import type { Pareador } from './equivalente'
import { LIMITES_COMPRA } from './tipos'
import type { ItemListaGenerica } from './tipos'

export interface ListaParaComparar {
  cesta: ItemCesta[]
  /** Nomes dos itens sem produto equivalente na base: a tela avisa, nunca some com eles calada. */
  semEquivalente: string[]
  /** Nomes em que a comparação usa embalagens inteiras no lugar da medida pedida. */
  quantidadeAproximada: string[]
}

export function converterListaParaComparar(
  itens: readonly ItemListaGenerica[],
  pareador: Pick<Pareador, 'achar'>,
): ListaParaComparar {
  const quantidades = new Map<string, number>()
  const semEquivalente: string[] = []
  const quantidadeAproximada: string[] = []
  for (const item of itens) {
    const equivalente = pareador.achar(item)
    if (!equivalente) {
      semEquivalente.push(item.nome)
      continue
    }
    const exata = embalagensDaLinha(item.quantidade, item.unidade, equivalente.tamanho)
    const inteira = exata === null ? 1 : Math.max(1, Math.ceil(exata))
    if (exata !== inteira) quantidadeAproximada.push(item.nome)
    quantidades.set(equivalente.produtoId, (quantidades.get(equivalente.produtoId) ?? 0) + inteira)
  }
  const cesta = [...quantidades].map(([productId, qtd]) => ({
    productId,
    qtd: Math.min(qtd, LIMITES_COMPRA.maxQuantidade),
  }))
  return { cesta, semEquivalente, quantidadeAproximada }
}

let pareadorDaBase: Pareador | null = null

/** Só depois de <ComDados>: usa a base completa que a própria comparação já baixou. */
export function obterPareadorDaBase(): Pareador {
  pareadorDaBase ??= criarPareador({
    produtos: products.filter((produto) => precosDoProduto(produto.id).length > 0),
    idAtual: (id) => acharProduto(id)?.id,
    qtdMercados: (id) => precosDoProduto(id).length,
    menorOferta: (id) => {
      const menor = precosDoProduto(id)[0]
      return menor ? { preco: menor.price, mercadoId: menor.marketId, coletadoEm: menor.collectedAt } : null
    },
  })
  return pareadorDaBase
}
