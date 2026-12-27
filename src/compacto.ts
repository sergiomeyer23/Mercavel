import type { PrecoDeClube, Price, Product } from './types'

// a base tem milhares de linhas, então os arquivos usam chaves curtas (ver scripts/montar-base.mjs)
// e aqui elas viram as entidades que o resto do site usa. Fica separado do data.ts (sem importar json)
// porque o build também usa pra montar o resumo da home (src/servidor.ts)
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
  // preço de clube, quando o mercado publica: valor, nome do clube, condição e último dia de validade
  vc?: number
  cl?: string
  cc?: string
  cf?: string
  // data da leitura deste preço, na loja lida aos poucos (Muffatão); nos outros vale a coleta do mercado
  d?: string
}

const sitesDosMercados: Record<string, string> = {
  muffato: 'https://www.supermuffato.com.br',
  festval: 'https://www.festval.com',
  irani: 'https://www.irani.delivery',
  riviera: 'https://www.rmaisdelivery.com.br',
  puppo: 'https://www.superpuppogo.com.br',
  muffatao: 'https://muffataosupermercado.instabuy.com.br',
}
const nomesDasFontes: Record<string, string> = {
  muffato: 'site do Muffato',
  festval: 'site do Festval',
  atacadao: 'site do Atacadão',
  irani: 'loja online do Irani',
  riviera: 'loja online do Riviera',
  puppo: 'loja online do Puppo',
  muffatao: 'loja online do Muffatão',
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

const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

// oferta vencida some sozinha, mesmo que a base seja de uma coleta anterior
function expandirClube(p: PrecoCompacto, hoje: string): PrecoDeClube | null {
  if (!p.vc || !p.cl || !(p.vc > 0 && p.vc < p.v)) return null
  if (p.cf && p.cf < hoje) return null
  return { price: p.vc, name: p.cl, condition: p.cc ?? null, until: p.cf ?? null }
}

// coletas: data da coleta mais recente de cada mercado (uma por mercado, pra base não mudar inteira todo dia)
export function expandirPrecos(
  lista: PrecoCompacto[],
  coletas: Record<string, string>,
  agora = new Date(),
): Price[] {
  const hoje = formatoDia.format(agora)
  return lista.map((p) => {
    const club = expandirClube(p, hoje)
    return {
      id: `${p.m}--${p.p}`,
      productId: p.p,
      marketId: p.m,
      price: p.v,
      ...(club ? { club } : {}),
      priceType: 'ONLINE' as const,
      collectedAt: p.d ?? coletas[p.m] ?? SEM_DATA,
      source: nomesDasFontes[p.m] ?? `site do ${p.m}`,
      sourceUrl: p.l ? (p.l.startsWith('http') ? p.l : (sitesDosMercados[p.m] ?? '') + p.l) : null,
      availability: p.a ? ('IN_STOCK' as const) : ('OUT_OF_STOCK' as const),
      marketOriginalCategory: p.k,
      marketEan: null,
      marketProductName: p.n ?? null,
      marketBrand: null,
    }
  })
}
