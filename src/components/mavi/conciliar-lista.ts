import type { ItemListaGenerica } from '../../gondola/tipos'
import type { EstadoMavi } from '../../mavi/contratos'

/** Mesmo id que `itensParaListaCompras` dá à linha na gôndola (conferido em teste). */
export function idItemDaLinha(linhaId: string): string {
  return `mavi-${linhaId}`.slice(0, 80)
}

/**
 * A pessoa pode ter apagado item ou mudado quantidade em /lista. Sem trazer isso para a conversa,
 * abrir a Mavi ressuscitaria o item e o contador mudaria sozinho.
 * Sem Lista da Mavi salva não há com o que comparar: o estado volta igual.
 */
export function conciliarComLista(
  estado: EstadoMavi,
  itensDaLista: readonly ItemListaGenerica[] | undefined,
): EstadoMavi {
  if (!itensDaLista) return estado
  const porId = new Map(itensDaLista.map((item) => [item.id, item]))
  let mudou = false
  const linhas = estado.linhas.flatMap((linha) => {
    const item = porId.get(idItemDaLinha(linha.pedido.linhaId))
    if (!item) {
      mudou = true
      return []
    }
    const mesmaUnidade = (item.unidade ?? 'un') === linha.pedido.unidadeCompra
    if (!mesmaUnidade || item.quantidade === linha.pedido.quantidadeCompra) return [linha]
    mudou = true
    return [{ ...linha, pedido: { ...linha.pedido, quantidadeCompra: item.quantidade } }]
  })
  return mudou ? { ...estado, linhas } : estado
}
