import type { Price, PriceType, Product } from './types'

// contas que não dependem da base carregada: o site e o build (resumo da home) usam as mesmas

export function mediaValores(valores: number[]) {
  if (valores.length === 0) return null
  const soma = valores.reduce((total, v) => total + v, 0)
  return soma / valores.length
}

// preços que davam pra comprar na data da coleta, do mais barato pro mais caro
// (os que estão sem estoque ficam de fora)
export function precosDisponiveis(lista: Price[] | undefined, tipo?: PriceType): Price[] {
  let saida = (lista ?? []).filter((p) => p.availability === 'IN_STOCK')
  if (tipo) saida = saida.filter((p) => p.priceType === tipo)
  return saida.sort((a, b) => a.price - b.price)
}

export function agruparPorProduto(prices: Price[]) {
  const mapa = new Map<string, Price[]>()
  for (const p of prices) {
    const lista = mapa.get(p.productId)
    if (lista) lista.push(p)
    else mapa.set(p.productId, [p])
  }
  return mapa
}

// produto (com preço em 2+ mercados) cujo nome casa com o padrão
// entre os que casam, fica o que está em mais mercados
export function escolherComparavel(produtos: Product[], mercadosDoProduto: (id: string) => number, padrao: RegExp) {
  let melhor: Product | undefined
  let mercadosDoMelhor = 1
  for (const p of produtos) {
    if (!padrao.test(p.name)) continue
    const n = mercadosDoProduto(p.id)
    if (n > mercadosDoMelhor) {
      melhor = p
      mercadosDoMelhor = n
    }
  }
  return melhor
}
