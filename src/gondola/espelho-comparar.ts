import { gerarUuid } from './armazenamento'
import { sugerirSetor } from './setores'
import { atualizarListaNoStore } from './store'
import { LIMITES_COMPRA } from './tipos'
import type { ItemListaGenerica } from './tipos'

/**
 * "+ comparar" também põe o produto na lista atual, para o contador do site ser um só.
 * Produto repetido soma quantidade na mesma linha; produto já pego volta a ficar pendente.
 */
export function somarProdutoNaLista(
  itens: readonly ItemListaGenerica[],
  produtoId: string,
  nome: string,
  novoId: string,
): ItemListaGenerica[] {
  if (!itens.some((item) => item.produtoId === produtoId)) {
    const novo: ItemListaGenerica = {
      id: novoId,
      nome: nome.trim().slice(0, LIMITES_COMPRA.maxNomeItem),
      quantidade: 1,
      unidade: 'un',
      setor: sugerirSetor(nome),
      pego: false,
      precoGondola: null,
      modoPreco: 'unitario',
      produtoId,
    }
    return [...itens, novo]
  }
  return itens.map((item) => {
    if (item.produtoId !== produtoId) return item
    if (item.pego) return { ...item, pego: false, quantidade: 1 }
    return { ...item, quantidade: Math.min(item.quantidade + 1, LIMITES_COMPRA.maxQuantidade) }
  })
}

export function espelharProdutoNaListaAtual(produtoId: string, nome: string): void {
  atualizarListaNoStore((itens) => somarProdutoNaLista(itens, produtoId, nome, gerarUuid()))
}
