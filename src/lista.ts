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

// soma do carrinho: só os itens marcados "já peguei", pelo menor preço coletado.
// item marcado sem preço não entra na soma e é contado à parte
export function somaDoCarrinho(
  itens: ItemLista[],
  peguei: ReadonlySet<string>,
  menorPreco: (productId: string) => number | undefined,
): { total: number; marcados: number; marcadosSemPreco: number } {
  let total = 0
  let marcados = 0
  let marcadosSemPreco = 0
  for (const item of itens) {
    if (!peguei.has(item.productId)) continue
    marcados += 1
    const preco = menorPreco(item.productId)
    if (preco === undefined) marcadosSemPreco += 1
    else total += preco * item.qtd
  }
  return { total, marcados, marcadosSemPreco }
}

// agrupa a lista por categoria (na ordem em que as categorias aparecem);
// item sem categoria conhecida cai em "Outros", sempre por último
export function agruparPorCategoria<T extends ItemLista>(
  itens: T[],
  categoriaDe: (productId: string) => string | undefined,
): { categoria: string; itens: T[] }[] {
  const grupos = new Map<string, T[]>()
  for (const item of itens) {
    const categoria = categoriaDe(item.productId) || 'Outros'
    const grupo = grupos.get(categoria)
    if (grupo) grupo.push(item)
    else grupos.set(categoria, [item])
  }
  return [...grupos.entries()]
    .map(([categoria, grupo]) => ({ categoria, itens: grupo }))
    .sort((a, b) => Number(a.categoria === 'Outros') - Number(b.categoria === 'Outros'))
}

// o conjunto "já peguei" guardado no navegador: aceita qualquer coisa e
// devolve só ids de texto, sem repetidos
export function limparPeguei(dados: unknown): string[] {
  if (!Array.isArray(dados)) return []
  return [...new Set(dados.filter((d): d is string => typeof d === 'string' && d.length > 0))]
}
