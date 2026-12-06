import type { Price, Product } from './types'

// a base tem milhares de linhas, então os arquivos usam chaves curtas (ver scripts/montar-base.mjs)
// e aqui elas viram as entidades que o resto do site usa. Fica separado do data.ts (sem importar json)
// porque o build também usa pra montar o resumo da home (vite.config.ts)
export interface ProdutoCompacto {
  id: string
  n: string
  b: string | null
  q: number
  u: Product['quantityUnit']
  t: string
  c: string
  s: string | null
  // foto original do produto (URL da VTEX do mercado); ausente quando nenhuma oferta trouxe foto
  i?: string | null
  // descrição do catálogo (texto do mercado, não ficha técnica); ausente quando o mercado não informou
  d?: string | null
}

export interface PrecoCompacto {
  p: string
  m: string
  v: number
  a: 0 | 1
  l: string | null
  k: string | null
  n?: string
}

const sitesDosMercados: Record<string, string> = {
  muffato: 'https://www.supermuffato.com.br',
  festval: 'https://www.festval.com',
  irani: 'https://www.irani.delivery',
  riviera: 'https://www.rmaisdelivery.com.br',
}
const nomesDasFontes: Record<string, string> = {
  muffato: 'site do Muffato',
  festval: 'site do Festval',
  atacadao: 'site do Atacadão',
  irani: 'loja online do Irani',
  riviera: 'loja online do Riviera',
  puppo: 'encarte do Puppo',
}

const SEM_DATA = new Date(0).toISOString()

export function expandirProdutos(lista: ProdutoCompacto[], eans: Record<string, string> = {}): Product[] {
  return lista.map((p) => ({
    id: p.id,
    name: p.n,
    brand: p.b ?? '',
    ean: eans[p.id] ?? null,
    unit: p.t,
    quantity: p.q,
    quantityUnit: p.u,
    categoryId: p.c,
    subcategory: p.s,
    imageUrl: p.i ?? null,
    description: p.d ?? null,
  }))
}

// coletas: data da coleta mais recente de cada mercado (uma por mercado, pra base não mudar inteira todo dia)
export function expandirPrecos(lista: PrecoCompacto[], coletas: Record<string, string>): Price[] {
  return lista.map((p) => ({
    id: `${p.m}--${p.p}`,
    productId: p.p,
    marketId: p.m,
    price: p.v,
    priceType: 'ONLINE',
    collectedAt: coletas[p.m] ?? SEM_DATA,
    source: nomesDasFontes[p.m] ?? `site do ${p.m}`,
    sourceUrl: p.l ? (p.l.startsWith('http') ? p.l : (sitesDosMercados[p.m] ?? '') + p.l) : null,
    availability: p.a ? 'IN_STOCK' : 'OUT_OF_STOCK',
    marketOriginalCategory: p.k,
    marketEan: null,
    marketProductName: p.n ?? null,
    marketBrand: null,
  }))
}
