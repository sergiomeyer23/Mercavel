// Cesta otimizada: em vez de comprar tudo num mercado só, cada item vai pro mercado onde está mais
// barato. Como cada item é escolhido sozinho (não há frete nem pedido mínimo na conta), pegar o menor
// preço de cada item já dá o menor total possível.

export interface Oferta {
  marketId: string
  price: number
}

interface ItemDaCesta {
  productId: string
  qtd: number
}

export interface ItemComprado {
  productId: string
  qtd: number
  preco: number
  subtotal: number
}

export interface CompraNoMercado {
  marketId: string
  itens: ItemComprado[]
  total: number
}

export interface MercadoUnico {
  marketId: string
  total: number
  // quantos itens da cesta o mercado tem e quais faltam
  itens: number
  faltantes: string[]
}

export interface CestaDividida {
  // onde comprar cada item, do mercado com maior total pro menor
  compras: CompraNoMercado[]
  // total da cesta dividida (todos os itens que algum mercado tem)
  total: number
  // itens que nenhum mercado tem
  semPreco: string[]
  // cada mercado comprando tudo sozinho (na ordem recebida)
  mercados: MercadoUnico[]
  // o mercado único mais barato: entre os que têm todos os itens; se nenhum tiver, o que tem mais itens
  referencia: MercadoUnico | null
  // total da cesta dividida só com os itens que a referência tem (pra comparar a mesma coisa)
  totalComparavel: number | null
  economia: number | null
  economiaPct: number | null
}

const centavos = (valor: number) => Math.round(valor * 100) / 100

export function dividirCesta(
  itens: ItemDaCesta[],
  ofertasDoItem: (productId: string) => Oferta[],
  idsDosMercados: string[],
): CestaDividida {
  const permitidos = new Set(idsDosMercados)
  const ofertas = new Map(
    itens.map((item) => [item.productId, ofertasDoItem(item.productId).filter((o) => permitidos.has(o.marketId))]),
  )
  const precoNoMercado = (productId: string, marketId: string) =>
    ofertas.get(productId)?.find((o) => o.marketId === marketId)?.price

  const mercados: MercadoUnico[] = idsDosMercados.map((marketId) => {
    let total = 0
    const faltantes: string[] = []
    for (const item of itens) {
      const preco = precoNoMercado(item.productId, marketId)
      if (preco === undefined) faltantes.push(item.productId)
      else total += preco * item.qtd
    }
    return { marketId, total: centavos(total), itens: itens.length - faltantes.length, faltantes }
  })

  const candidatos = mercados.filter((m) => m.itens > 0)
  const referencia =
    [...candidatos].sort((a, b) => a.faltantes.length - b.faltantes.length || a.total - b.total)[0] ?? null

  // menor preço de cada item; no empate fica a referência (menos paradas), depois a ordem dos mercados
  const ordem = (marketId: string) => (marketId === referencia?.marketId ? -1 : idsDosMercados.indexOf(marketId))
  const porMercado = new Map<string, ItemComprado[]>()
  const semPreco: string[] = []
  for (const item of itens) {
    const lista = ofertas.get(item.productId) ?? []
    if (lista.length === 0) {
      semPreco.push(item.productId)
      continue
    }
    const melhor = [...lista].sort((a, b) => a.price - b.price || ordem(a.marketId) - ordem(b.marketId))[0]
    const comprados = porMercado.get(melhor.marketId) ?? []
    comprados.push({ productId: item.productId, qtd: item.qtd, preco: melhor.price, subtotal: centavos(melhor.price * item.qtd) })
    porMercado.set(melhor.marketId, comprados)
  }

  const compras = [...porMercado.entries()]
    .map(([marketId, comprados]) => ({
      marketId,
      itens: comprados,
      total: centavos(comprados.reduce((soma, c) => soma + c.preco * c.qtd, 0)),
    }))
    .sort((a, b) => b.total - a.total)
  const total = centavos(compras.reduce((soma, c) => soma + c.total, 0))

  let totalComparavel: number | null = null
  let economia: number | null = null
  let economiaPct: number | null = null
  if (referencia) {
    const faltaNaReferencia = new Set(referencia.faltantes)
    totalComparavel = centavos(
      compras.flatMap((c) => c.itens).reduce((soma, c) => (faltaNaReferencia.has(c.productId) ? soma : soma + c.preco * c.qtd), 0),
    )
    economia = centavos(referencia.total - totalComparavel)
    economiaPct = referencia.total > 0 ? (economia / referencia.total) * 100 : null
  }

  return { compras, total, semPreco, mercados, referencia, totalComparavel, economia, economiaPct }
}
