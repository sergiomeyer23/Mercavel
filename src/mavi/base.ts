import { agruparPorProduto, precosDisponiveis } from '../calculos'
import { lerGenerico, precosGenericos, produtoGenerico, tamanhoDe } from '../generico'
import type { Posto } from '../postos'
import { classificar, type Tipo } from '../taxonomia'
import type { Market, Price, Product } from '../types'

// Adapter da base atual do Mercavel. A fonte continua sendo o JSON versionado
// lido por src/servidor.ts; a Mavi só monta índices em memória por processo.

export interface OfertaCorteBase {
  mercado: string
  nome: string
  precoKg: number
  clubeKg?: number
  link?: string
  coletadoEm?: string
}

export interface CorteBase {
  animal: string
  corte: string
  ofertas: OfertaCorteBase[]
}

export interface EntradaBaseMavi {
  produtos: Product[]
  precos: Price[]
  mercados: Market[]
  coletas: Record<string, string>
  versao: string
  cortes?: CorteBase[]
  coletasCarnes?: Record<string, string>
  postos?: Posto[]
}

export interface ProdutoIndexado {
  produto: Product
  tipo: Tipo
  tamanho: string | null
  nomeNormalizado: string
  marcaNormalizada: string
  tokens: string[]
}

export interface BaseMavi {
  produtos: Product[]
  precos: Price[]
  mercados: Market[]
  coletas: Record<string, string>
  versao: string
  cortes: CorteBase[]
  coletasCarnes: Record<string, string>
  /** Preços de combustível da ANP; servem para responder, nunca entram na lista. */
  postos: Posto[]
  produtoPorId: Map<string, Product>
  mercadoPorId: Map<string, Market>
  precosPorProduto: Map<string, Price[]>
  ofertasPorProduto: Map<string, Price[]>
  indexados: ProdutoIndexado[]
  indexadoPorId: Map<string, ProdutoIndexado>
  produtosPorTipo: Map<string, ProdutoIndexado[]>
  idsPorToken: Map<string, Set<string>>
  ofertasGenericas: Map<string, Price[]>
}

export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function tokensDe(texto: string): string[] {
  return normalizarTexto(texto).split(' ').filter(Boolean)
}

export function centavos(valor: number): number {
  return Math.round(valor * 100)
}

export function coletaAntiga(coletadoEm: string, agora = new Date()): boolean {
  const ms = agora.getTime() - new Date(coletadoEm).getTime()
  return Number.isFinite(ms) && ms > 7 * 86_400_000
}

export function criarBaseMavi(entrada: EntradaBaseMavi): BaseMavi {
  const precosPorProduto = agruparPorProduto(entrada.precos)
  const ofertasPorProduto = new Map<string, Price[]>()
  for (const [produtoId, precos] of precosPorProduto) {
    ofertasPorProduto.set(produtoId, precosDisponiveis([...precos]))
  }

  const indexados = entrada.produtos.map((produto) => {
    const tipo = classificar(produto)
    const nomeNormalizado = normalizarTexto(produto.name)
    const marcaNormalizada = normalizarTexto(produto.brand)
    return {
      produto,
      tipo,
      tamanho: tamanhoDe(produto),
      nomeNormalizado,
      marcaNormalizada,
      tokens: tokensDe(`${produto.name} ${produto.brand} ${tipo.nome}`),
    }
  })

  const produtosPorTipo = new Map<string, ProdutoIndexado[]>()
  const idsPorToken = new Map<string, Set<string>>()
  for (const indexado of indexados) {
    const doTipo = produtosPorTipo.get(indexado.tipo.id) ?? []
    doTipo.push(indexado)
    produtosPorTipo.set(indexado.tipo.id, doTipo)
    for (const token of new Set(indexado.tokens)) {
      const ids = idsPorToken.get(token) ?? new Set<string>()
      ids.add(indexado.produto.id)
      idsPorToken.set(token, ids)
    }
  }

  return {
    produtos: entrada.produtos,
    precos: entrada.precos,
    mercados: entrada.mercados,
    coletas: entrada.coletas,
    versao: entrada.versao,
    cortes: entrada.cortes ?? [],
    coletasCarnes: entrada.coletasCarnes ?? {},
    postos: entrada.postos ?? [],
    produtoPorId: new Map(entrada.produtos.map((p) => [p.id, p])),
    mercadoPorId: new Map(entrada.mercados.map((m) => [m.id, m])),
    precosPorProduto,
    ofertasPorProduto,
    indexados,
    indexadoPorId: new Map(indexados.map((i) => [i.produto.id, i])),
    produtosPorTipo,
    idsPorToken,
    ofertasGenericas: new Map(),
  }
}

export function produtoDaBase(base: BaseMavi, produtoId: string): Product | null {
  return base.produtoPorId.get(produtoId) ?? produtoGenerico(produtoId)
}

export function ofertasDoProduto(base: BaseMavi, produtoId: string): Price[] {
  const generico = lerGenerico(produtoId)
  if (!generico) return base.ofertasPorProduto.get(produtoId) ?? []

  const guardadas = base.ofertasGenericas.get(produtoId)
  if (guardadas) return guardadas

  const todas = precosGenericos(produtoId, base.produtos, (id) => base.ofertasPorProduto.get(id))
  const menorPorMercado = new Map<string, Price>()
  for (const preco of todas) {
    const atual = menorPorMercado.get(preco.marketId)
    if (!atual || preco.price < atual.price) menorPorMercado.set(preco.marketId, preco)
  }
  const ofertas = [...menorPorMercado.values()].sort((a, b) => a.price - b.price)
  base.ofertasGenericas.set(produtoId, ofertas)
  return ofertas
}

export function nomeMercado(base: BaseMavi, mercadoId: string): string {
  const mercado = base.mercadoPorId.get(mercadoId)
  return mercado?.shortName ?? mercado?.name ?? mercadoId
}
