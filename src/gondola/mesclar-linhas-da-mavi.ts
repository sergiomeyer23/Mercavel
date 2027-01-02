import { limparQuantidade } from './calculos'
import { chaveDoNome } from './lista-mobile-regras'
import type { ItemListaGenerica } from './tipos'

export interface MudancaDaMavi {
  /** Todas as linhas da conversa depois da resposta, já no formato da lista. */
  itensDaMavi: readonly ItemListaGenerica[]
  /** Ids (formato da lista) das linhas novas ou alteradas por esta resposta. */
  mudados: ReadonlySet<string>
  /** Ids das linhas que a pessoa tirou pela conversa. */
  removidos: ReadonlySet<string>
}

/**
 * Leva só o que a conversa mudou para a lista em exibição. O que a pessoa fez nela (pego, preço,
 * categoria, nome editado, itens manuais) fica como está.
 */
export function mesclarLinhasDaMavi(
  itens: readonly ItemListaGenerica[],
  { itensDaMavi, mudados, removidos }: MudancaDaMavi,
): ItemListaGenerica[] {
  const resultado = itens.filter((item) => !removidos.has(item.id))
  for (const novo of itensDaMavi) {
    if (!mudados.has(novo.id)) continue
    const indice = resultado.findIndex((item) => item.id === novo.id)
    if (indice >= 0) {
      const { pego, precoGondola, modoPreco, setor } = resultado[indice]
      resultado[indice] = { ...novo, pego, precoGondola, modoPreco, setor }
      continue
    }
    // O mesmo item já digitado à mão passa a ser a linha da Mavi: duas linhas iguais confundiriam.
    const repetido = resultado.findIndex(
      (item) =>
        chaveDoNome(item.nome) === chaveDoNome(novo.nome) &&
        (item.unidade ?? 'un') === (novo.unidade ?? 'un') &&
        !itensDaMavi.some((outro) => outro.id === item.id),
    )
    if (repetido < 0) {
      resultado.push(novo)
      continue
    }
    const atual = resultado[repetido]
    resultado[repetido] = {
      ...atual,
      id: novo.id,
      quantidade: limparQuantidade(atual.quantidade + novo.quantidade),
      pego: false,
      ...(novo.produtoId ? { produtoId: novo.produtoId } : {}),
    }
  }
  return resultado
}
