import marketsJson from './data/markets.json'
import categoriesJson from './data/categories.json'
import coletasJson from './data/coletas.json'
import { agruparPorProduto } from './calculos'
import { precosGenericos, produtoGenerico } from './generico'
import { expandirPrecos, expandirProdutos } from './compacto'
import type { PrecoCompacto, ProdutoCompacto } from './compacto'
import type { Category, Market, Price, Product } from './types'
import type { Posto } from './postos'
import { validarPostos } from './postos'

// mercados, categorias e datas de coleta são pequenos e vão junto com o site.
// produtos e preços (a base inteira, uns 2,5 MB) só são baixados quando alguma página precisa deles:
// chame carregarDados() antes de usar products, prices e companhia. A home não precisa (usa o resumo do build).

// data da coleta mais recente de cada mercado (uma por mercado, pra base não mudar inteira todo dia)
export const coletas: Record<string, string> = coletasJson

export const markets = marketsJson as Market[]
export const categories = categoriesJson as Category[]

// as variáveis abaixo são "live bindings": começam vazias e passam a valer quando a base chega
export let products: Product[] = []
export let prices: Price[] = []

// preços de cada produto, pra não varrer a lista inteira a cada consulta
export let pricesByProduct = new Map<string, Price[]>()

// só os mercados que têm preço na base entram nas comparações (os outros estão cadastrados, mas sem coleta)
export let mercadosComPrecos: Market[] = []

// hoje todo preço é de e-commerce; o filtro por tipo só faz sentido quando houver preço de loja
export let temPrecoDeLoja = false

// o filtro de clube só aparece quando algum mercado publicou preço de clube
export let temPrecoDeClube = false

let productsById = new Map<string, Product>()
let porSufixo = new Map<string, Product | null>()

// apelidos de produtos fundidos (3o passe): id antigo -> id novo, EAN antigo -> id novo
let apelidosPorId = new Map<string, string>()
let apelidosPorEan = new Map<string, string>()
let idPorEan = new Map<string, string>()

// o id é "nome-abc123": o final vem do código de barras e não muda, mas o nome pode mudar no mercado.
// então um link ou cesta antigos ainda acham o produto pelo final (se ele for único)
const sufixo = (id: string) => id.slice(id.lastIndexOf('-') + 1)

function instalar(
  produtosCompactos: ProdutoCompacto[],
  precosCompactos: PrecoCompacto[],
  eans: Record<string, string> = {},
  fusoes: { porId?: Record<string, string>; porEan?: Record<string, string> } = {},
) {
  products = expandirProdutos(produtosCompactos, eans)
  prices = expandirPrecos(precosCompactos, coletas)
  pricesByProduct = agruparPorProduto(prices)
  const idsComPrecos = new Set(prices.map((p) => p.marketId))
  mercadosComPrecos = markets.filter((m) => idsComPrecos.has(m.id))
  temPrecoDeLoja = prices.some((p) => p.priceType === 'PHYSICAL')
  temPrecoDeClube = prices.some((p) => p.club)
  productsById = new Map(products.map((p) => [p.id, p]))
  apelidosPorId = new Map(Object.entries(fusoes.porId ?? {}))
  apelidosPorEan = new Map(Object.entries(fusoes.porEan ?? {}))
  idPorEan = new Map(Object.entries(eans).map(([id, ean]) => [ean, id]))
  porSufixo = new Map()
  for (const p of products) {
    const s = sufixo(p.id)
    porSufixo.set(s, porSufixo.has(s) ? null : p)
  }
}

let carregamento: Promise<void> | null = null
let pronto = false
let avisarPronto: () => void = () => {}
const quandoPronto = new Promise<void>((resolve) => {
  avisarPronto = resolve
})

export function dadosProntos() {
  return pronto
}

// baixa a base (uma vez só). Se falhar, a próxima chamada tenta de novo
export function carregarDados(): Promise<void> {
  carregamento ??= Promise.all([
    import('./data/products.json'),
    import('./data/prices.json'),
    import('./data/ean-produtos.json'),
    import('./data/fusoes.json'),
  ]).then(
    ([produtosJson, precosJson, eansJson, fusoesJson]) => {
      instalar(
        produtosJson.default as ProdutoCompacto[],
        precosJson.default as PrecoCompacto[],
        eansJson.default as Record<string, string>,
        fusoesJson.default as { porId: Record<string, string>; porEan: Record<string, string> },
      )
      pronto = true
      avisarPronto()
    },
    (erro: unknown) => {
      carregamento = null
      throw erro
    },
  )
  return carregamento
}

// preços de combustível (Bombavel): JSON pequeno, carregado sob demanda no
// mesmo padrão da base de produtos — import dinâmico, uma vez só, e o arquivo
// pode estar vazio (a página mostra estado vazio). Linhas fora do formato são
// descartadas na validação, nunca quebram a página.
// Os preços de farmácia NÃO passam por aqui: o JSON tem 74 mil preços e a
// busca roda no servidor, em /api/medivel-precos (ver src/farmacia.ts).
export let postos: Posto[] = []

let carregamentoPostos: Promise<void> | null = null

export function carregarPostos(): Promise<void> {
  carregamentoPostos ??= import('./data/postos.json').then(
    (postosJson) => {
      postos = validarPostos(postosJson.default)
    },
    (erro: unknown) => {
      carregamentoPostos = null
      throw erro
    },
  )
  return carregamentoPostos
}

// espera a base chegar sem pedir o download (quem não precisa dela agora, como a cesta guardada)
export function aoCarregarDados(): Promise<void> {
  return quandoPronto
}

export function acharProduto(id: string | undefined): Product | undefined {
  if (!id) return undefined
  if (id.startsWith('tipo~')) return produtoGenerico(id) ?? undefined
  const direto = productsById.get(id)
  if (direto) return direto
  // id de produto fundido no 3o passe: a URL antiga continua abrindo o sobrevivente
  const apelido = apelidosPorId.get(id)
  if (apelido) return productsById.get(apelido)
  return porSufixo.get(sufixo(id)) ?? undefined
}

// preços de um produto ou de um item genérico da lista (calculado na primeira vez e guardado)
export function linhasDePreco(id: string): Price[] | undefined {
  if (id.startsWith('tipo~') && !pricesByProduct.has(id) && products.length > 0) {
    pricesByProduct.set(id, precosGenericos(id, products, (p) => pricesByProduct.get(p)))
  }
  return pricesByProduct.get(id)
}

// por código de barras: o EAN do vencedor primeiro, depois o do perdedor (apelido)
export function acharProdutoPorEan(ean: string | undefined): Product | undefined {
  if (!ean) return undefined
  const id = idPorEan.get(ean) ?? apelidosPorEan.get(ean)
  return id ? productsById.get(id) : undefined
}
