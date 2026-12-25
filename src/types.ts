export type PriceType =
  | 'ONLINE'
  | 'PHYSICAL'
  | 'APP'
  | 'CLUB'
  | 'PROMOTION'
  | 'WHOLESALE'
  | 'UNKNOWN'

export interface Market {
  id: string
  name: string
  shortName: string
  slug: string
  city: string
  state: string
  website: string | null
  onlineShoppingAvailable: boolean
  // caminho da logo dentro de public/ - enquanto for null, o site mostra um
  // escudo com as iniciais na cor do mercado
  logo: string | null
  cor: string
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string
  parentCategoryId: string | null
}

export interface Product {
  id: string
  name: string
  brand: string
  ean: string | null
  unit: string
  quantity: number
  quantityUnit: string
  categoryId: string
  // segundo nível da árvore do mercado (ex: "Açúcar e adoçantes"), só pra filtrar dentro da categoria
  subcategory?: string | null
  // foto original do produto (URL da VTEX do mercado); sem foto, o site mostra o emoji
  imageUrl?: string | null
  // descrição do catálogo (texto do mercado, não ficha técnica)
  description?: string | null
}

// preço que só vale pra quem é cadastrado no clube de vantagens do mercado
export interface PrecoDeClube {
  price: number
  // nome do programa (ex: "Clubi")
  name: string
  // limite por cliente, quantidade mínima... null quando o mercado não informa
  condition: string | null
  // último dia da oferta (AAAA-MM-DD, horário de Brasília)
  until: string | null
}

export interface Price {
  id: string
  productId: string
  marketId: string
  // preço normal, que vale pra todo mundo
  price: number
  // só existe quando o mercado publica um preço de clube menor que o normal
  club?: PrecoDeClube
  priceType: PriceType
  collectedAt: string
  source: string
  sourceUrl: string | null
  availability: 'IN_STOCK' | 'OUT_OF_STOCK'
  // categoria que o mercado usa lá no site dele (antes de eu padronizar)
  marketOriginalCategory: string | null
  // dados da oferta na loja: o nosso produto é genérico, quem tem marca e
  // código de barras é o produto de cada mercado
  marketEan: string | null
  marketProductName: string | null
  origemId?: string // só nos preços de item genérico: o produto que este preço é
  marketBrand: string | null
}
