// lógica pura da lista de compras que compara a cesta (/lista)
// preço nunca é inventado: item sem preço coletado fica fora da conta e é rotulado

export interface ItemLista {
  productId: string
  qtd: number
}

export interface TotalMercado {
  marketId: string
  total: number
  comPreco: number // quantos produtos da lista têm preço neste mercado
  totalProdutos: number
  completo: boolean
}

// total da cesta em cada mercado. Quem tem a lista completa vem primeiro, do mais
// barato ao mais caro; total parcial vem depois, rotulado pela contagem, e nunca
// ganha posição como se fosse completo (mesma regra da tela da cesta)
export function totaisPorMercado(
  itens: ItemLista[],
  marketIds: string[],
  precoNoMercado: (productId: string, marketId: string) => number | undefined,
): TotalMercado[] {
  return marketIds
    .map((marketId) => {
      let total = 0
      let comPreco = 0
      for (const item of itens) {
        const preco = precoNoMercado(item.productId, marketId)
        if (preco === undefined) continue
        comPreco += 1
        total += preco * item.qtd
      }
      return { marketId, total, comPreco, totalProdutos: itens.length, completo: comPreco === itens.length }
    })
    .sort((a, b) => Number(b.completo) - Number(a.completo) || b.comPreco - a.comPreco || a.total - b.total)
}
