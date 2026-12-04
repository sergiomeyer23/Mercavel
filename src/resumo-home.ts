import { agruparPorProduto, escolherComparavel, mediaValores, precosDisponiveis } from './calculos'
import type { Category, Price, Product } from './types'

// A home mostra só números gerais, as médias por categoria e 8 destaques. Esse resumo é calculado no build
// (módulo virtual "virtual:resumo-home", ver vite.config.ts), assim a home abre sem baixar a base de preços

// itens do dia a dia que quase todo mundo compra; pega o primeiro de cada tipo que tem preço em 2+ mercados
export const PADROES_DESTAQUE = [
  /^arroz .*\b5 ?kg/i,
  /^leite .*integral.*\b1 ?l\b/i,
  /^caf[eé] .*\b500 ?g/i,
  /^detergente .*\b500 ?ml/i,
  /^refrigerante .*\b2 ?l\b/i,
  /^papel higi[eê]nico/i,
  /^feij[aã]o .*\b1 ?kg/i,
  /^a[cç][uú]car .*\b1 ?kg/i,
]

export interface ResumoHome {
  mercadosComPrecos: string[]
  totalProdutos: number
  totalPrecos: number
  produtosPorCategoria: Record<string, number>
  // média de preço por categoria, da maior pra menor (só as que têm preço)
  medias: { categoryId: string; media: number }[]
  // produto em destaque e os preços dele (com estoque, do mais barato pro mais caro)
  destaques: { produto: Product; precos: Price[] }[]
}

export function montarResumoHome(categories: Category[], products: Product[], prices: Price[]): ResumoHome {
  const porProduto = agruparPorProduto(prices)
  const disponiveis = (id: string) => precosDisponiveis(porProduto.get(id))

  const produtosPorCategoria: Record<string, number> = {}
  const categoriaDoProduto = new Map<string, string>()
  for (const p of products) {
    produtosPorCategoria[p.categoryId] = (produtosPorCategoria[p.categoryId] ?? 0) + 1
    categoriaDoProduto.set(p.id, p.categoryId)
  }

  const valoresPorCategoria = new Map<string, number[]>()
  for (const pr of prices) {
    if (pr.availability !== 'IN_STOCK') continue
    const cat = categoriaDoProduto.get(pr.productId)
    if (cat === undefined) continue
    const lista = valoresPorCategoria.get(cat)
    if (lista) lista.push(pr.price)
    else valoresPorCategoria.set(cat, [pr.price])
  }
  const medias = categories
    .map((cat) => ({ categoryId: cat.id, media: mediaValores(valoresPorCategoria.get(cat.id) ?? []) }))
    .filter((m): m is { categoryId: string; media: number } => m.media !== null)
    .sort((a, b) => b.media - a.media)

  const destaques = PADROES_DESTAQUE.map((r) => escolherComparavel(products, (id) => disponiveis(id).length, r))
    .filter((p) => p !== undefined)
    .map((produto) => ({ produto, precos: disponiveis(produto.id) }))

  return {
    mercadosComPrecos: [...new Set(prices.map((p) => p.marketId))],
    totalProdutos: products.length,
    totalPrecos: prices.length,
    produtosPorCategoria,
    medias,
    destaques,
  }
}
