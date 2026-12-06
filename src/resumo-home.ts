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
  // foto de um produto real de cada categoria (pra capa da categoria não ser um emoji genérico)
  fotoPorCategoria: Record<string, string>
  // média de preço por categoria, da maior pra menor (só as que têm preço)
  medias: { categoryId: string; media: number }[]
  // produto em destaque e os preços dele (com estoque, do mais barato pro mais caro)
  destaques: { produto: Product; precos: Price[] }[]
}

// a foto de cada categoria é, de preferência, um item do dia a dia que todo mundo reconhece
// (arroz pra Mercearia, pão pra Padaria); sem um desses, cai no produto comparado em mais mercados
export const PADROES_POR_CATEGORIA: Record<string, RegExp[]> = {
  'cat-mercearia': [/^arroz /i, /^feij[aã]o /i, /^a[cç][uú]car /i, /^caf[eé] /i, /^macarr[aã]o /i, /^farinha /i, /^óleo /i, /^azeite /i],
  'cat-carnes': [/^carne /i, /^picanha /i, /^frango /i, /^peito /i, /^lingui[cç]a /i, /^salsicha /i, /^costela /i, /^alcatra /i],
  'cat-bebidas': [/^refrigerante /i, /^cerveja /i, /^suco /i, /^vinho /i, /^água /i, /^energ[eé]tico /i],
  'cat-laticinios': [/^leite /i, /^queijo /i, /^iogurte /i, /^manteiga /i, /^requeij[aã]o /i, /^creme de leite/i],
  'cat-hortifruti': [
    /^banana /i,
    /^maçã /i,
    /^tomate /i,
    /^alface /i,
    /^batata /i,
    /^laranja /i,
    /^uva /i,
    /^ameixa /i,
    /^cenoura /i,
    /^cebola /i,
    /^piment[aã]o /i,
    /^ovos /i,
  ],
  'cat-higiene': [/^sabonete /i, /^shampoo /i, /^creme dental/i, /^desodorante /i, /^papel higi[eê]nico/i],
  'cat-limpeza': [/^detergente /i, /^sab[aã]o /i, /^água sanitária/i, /^desinfetante /i, /^amaciante /i],
  'cat-padaria': [/^p[aã]o /i, /^bolo /i, /^biscoito /i, /^torrada /i],
  'cat-congelados': [/^pizza /i, /^sorvete /i, /^lasanha /i, /^hamb[uú]rguer/i, /^batata .*congelada/i],
  'cat-pet': [/^ra[cç][aã]o /i, /^sach[eê] /i],
  'cat-outros': [],
  'cat-alimentos': [],
}

// a foto da categoria é a de um produto real dela: primeiro um item do dia a dia (ver PADROES_POR_CATEGORIA),
// senão o comparado em mais mercados; desempata pelo menor preço e pelo id, pra não mudar a cada coleta
export function fotoDaCategoria(
  categoriaId: string,
  produtosDaCategoria: Product[],
  disponiveis: (id: string) => Price[],
): string | null {
  const candidatos = produtosDaCategoria
    .filter((p) => p.imageUrl)
    .map((p) => {
      const precos = disponiveis(p.id)
      return {
        produto: p,
        mercados: new Set(precos.map((pr) => pr.marketId)).size,
        menorPreco: precos.length > 0 ? Math.min(...precos.map((pr) => pr.price)) : null,
      }
    })
    .filter((c): c is { produto: Product; mercados: number; menorPreco: number } => c.menorPreco !== null && c.mercados > 0)
    .sort((a, b) => b.mercados - a.mercados || a.menorPreco - b.menorPreco || (a.produto.id < b.produto.id ? -1 : 1))
  if (candidatos.length === 0) return null
  for (const padrao of PADROES_POR_CATEGORIA[categoriaId] ?? []) {
    const achado = candidatos.find((c) => padrao.test(c.produto.name))
    if (achado) return achado.produto.imageUrl!
  }
  return candidatos[0].produto.imageUrl!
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

  const fotoPorCategoria: Record<string, string> = {}
  for (const cat of categories) {
    const foto = fotoDaCategoria(
      cat.id,
      products.filter((p) => p.categoryId === cat.id),
      disponiveis,
    )
    if (foto) fotoPorCategoria[cat.id] = foto
  }

  return {
    mercadosComPrecos: [...new Set(prices.map((p) => p.marketId))],
    totalProdutos: products.length,
    totalPrecos: prices.length,
    produtosPorCategoria,
    fotoPorCategoria,
    medias,
    destaques,
  }
}
