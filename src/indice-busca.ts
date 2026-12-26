// Carregamento, validação, cache com revalidação e busca sobre o índice compacto
// (public/dados/busca-indice.json), mantendo paridade nos 3 modos do filtro de clube
// sem nunca baixar products.json nem prices.json automaticamente.

import { clubeDoPreco, precoEfetivo, precosComClube } from './calculos'
import type { ModoClube } from './calculos'
import { casaNoNome, cortesDaBusca } from './carnes'
import { limparPrefetchIndiceBusca, requisitarIndiceBuscaTexto, URL_INDICE_BUSCA } from './prefetch-busca'
import type { PrecoDeClube, Price } from './types'
import { semAcento } from './utils'

export const VERSAO_INDICE_ESPERADA = 1
const NOME_CACHE_INDICE = 'mercavel-busca-v1'
const SEM_DATA = new Date(0).toISOString()

export type OrdemBusca = 'relevancia' | 'menor' | 'nome'

export type TuplaItemIndice = [
  id: string,
  nome: string,
  marca: string,
  unidade: string,
  catIdx: number,
  qtdMercados: number,
  minNormal: number | null,
  minMercadoIdx: number,
  maxNormal: number | null,
  dataOverride?: string,
]

export type TuplaOfertaClube = [
  mercadoIdx: number,
  precoNormal: number,
  dataOverride: string,
  precoClube?: number,
  clubeNomeIdx?: number,
  condicao?: string,
  until?: string,
]

export interface IndiceBuscaBruto {
  v: number
  geradoEm: string
  coletas: Record<string, string>
  mercados: string[]
  categorias: string[]
  clubesNomes: string[]
  itens: TuplaItemIndice[]
  clubes: Record<string, TuplaOfertaClube[]>
}

export interface ItemIndiceBusca {
  indice: number
  id: string
  name: string
  brand: string
  unit: string
  categoryId: string
  qtdMercados: number
  minNormal: number | null
  minMercadoId: string | null
  maxNormal: number | null
  /** ISO ou AAAA-MM-DD da coleta do mercado do menor preço normal */
  minNormalColetadoEm: string | null
  /** texto normalizado (sem acento, minúsculo) calculado 1x no carregamento */
  textoBusca: string
  /** ofertas completas em estoque, preenchido apenas para produtos que possuem oferta de clube */
  ofertasClube: Price[] | null
}

export interface IndiceBusca {
  versao: number
  geradoEm: string
  coletas: Record<string, string>
  itens: ItemIndiceBusca[]
  temClube: boolean
}

export interface DestaqueExibicao {
  preco: number
  precoNormal: number
  marketId: string
  coletadoEm: string
  clube: PrecoDeClube | null
}

export interface ExibicaoItemIndice {
  destaque: DestaqueExibicao | null
  menorComparacao: { preco: number; marketId: string; temClube: boolean } | null
  maiorComparacao: number | null
  qtdMercados: number
  temClubeValido: boolean
}

export interface ResultadoItemBusca {
  item: ItemIndiceBusca
  exibicao: ExibicaoItemIndice
}

export interface ResultadoBuscaIndice {
  achados: ItemIndiceBusca[]
  filtrados: ResultadoItemBusca[]
  totalPorNome: number
  categoriasDoResultado: { id: string; qtd: number }[]
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function textoDeArrayDeStrings(valor: unknown): string[] | null {
  if (!Array.isArray(valor) || !valor.every((x) => typeof x === 'string')) return null
  return valor
}

/**
 * Valida o JSON do índice compacto e normaliza os textos uma única vez.
 * Lança erro claro se o payload estiver truncado, corrompido ou em versão incompatível.
 */
export function parsearIndiceBusca(bruto: unknown): IndiceBusca {
  if (!ehObjeto(bruto)) throw new Error('indice_invalido')
  if (bruto.v !== VERSAO_INDICE_ESPERADA) throw new Error('indice_versao_incompativel')
  if (typeof bruto.geradoEm !== 'string' || !bruto.geradoEm) throw new Error('indice_sem_data')
  if (!ehObjeto(bruto.coletas)) throw new Error('indice_coletas_invalidas')

  const mercados = textoDeArrayDeStrings(bruto.mercados)
  const categorias = textoDeArrayDeStrings(bruto.categorias)
  const clubesNomes = textoDeArrayDeStrings(bruto.clubesNomes)
  if (!mercados || !categorias || !clubesNomes) throw new Error('indice_tabelas_invalidas')
  if (!Array.isArray(bruto.itens)) throw new Error('indice_itens_invalidos')
  if (!ehObjeto(bruto.clubes)) throw new Error('indice_clubes_invalidos')

  const coletas: Record<string, string> = {}
  for (const [k, v] of Object.entries(bruto.coletas)) {
    if (typeof v === 'string') coletas[k] = v
  }

  const clubesBrutos = bruto.clubes as Record<string, unknown>
  const itens: ItemIndiceBusca[] = new Array(bruto.itens.length)
  let temClube = false

  for (let i = 0; i < bruto.itens.length; i++) {
    const row = bruto.itens[i]
    if (!Array.isArray(row) || row.length < 9) throw new Error(`indice_item_invalido_${i}`)
    const [id, name, brand, unit, catIdx, qtdMercados, minNormal, minMercadoIdx, maxNormal, dataOverride] = row
    if (
      typeof id !== 'string' ||
      !id ||
      typeof name !== 'string' ||
      typeof brand !== 'string' ||
      typeof unit !== 'string' ||
      typeof catIdx !== 'number' ||
      typeof qtdMercados !== 'number' ||
      (minNormal !== null && typeof minNormal !== 'number') ||
      typeof minMercadoIdx !== 'number' ||
      (maxNormal !== null && typeof maxNormal !== 'number')
    ) {
      throw new Error(`indice_item_campos_invalidos_${i}`)
    }
    const categoryId = categorias[catIdx] ?? 'cat-outros'
    const minMercadoId = minMercadoIdx >= 0 ? (mercados[minMercadoIdx] ?? null) : null
    const minNormalColetadoEm =
      minMercadoId !== null
        ? (typeof dataOverride === 'string' && dataOverride ? dataOverride : (coletas[minMercadoId] ?? SEM_DATA))
        : null

    let ofertasClube: Price[] | null = null
    const blocoClube = clubesBrutos[String(i)]
    if (blocoClube !== undefined) {
      if (!Array.isArray(blocoClube)) throw new Error(`indice_clube_invalido_${i}`)
      ofertasClube = blocoClube.map((o, j): Price => {
        if (!Array.isArray(o) || o.length < 3) throw new Error(`indice_oferta_invalida_${i}_${j}`)
        const [mIdx, precoNormal, dOverride, precoClube, clIdx, condicao, until] = o
        const marketId = typeof mIdx === 'number' ? mercados[mIdx] : undefined
        if (!marketId || typeof precoNormal !== 'number') throw new Error(`indice_oferta_campos_${i}_${j}`)
        const collectedAt = typeof dOverride === 'string' && dOverride ? dOverride : (coletas[marketId] ?? SEM_DATA)
        let club: PrecoDeClube | undefined
        if (typeof precoClube === 'number' && typeof clIdx === 'number' && precoClube > 0 && precoClube < precoNormal) {
          const nomeClube = clubesNomes[clIdx]
          if (nomeClube) {
            club = {
              price: precoClube,
              name: nomeClube,
              condition: typeof condicao === 'string' && condicao ? condicao : null,
              until: typeof until === 'string' && until ? until : null,
            }
            temClube = true
          }
        }
        return {
          id: `${marketId}--${id}`,
          productId: id,
          marketId,
          price: precoNormal,
          ...(club ? { club } : {}),
          priceType: 'ONLINE',
          collectedAt,
          source: '',
          sourceUrl: null,
          availability: 'IN_STOCK',
          marketOriginalCategory: null,
          marketEan: null,
          marketProductName: null,
          marketBrand: null,
        }
      })
    }

    itens[i] = {
      indice: i,
      id,
      name,
      brand,
      unit,
      categoryId,
      qtdMercados,
      minNormal,
      minMercadoId,
      maxNormal,
      minNormalColetadoEm,
      textoBusca: semAcento(`${name} ${brand}`),
      ofertasClube,
    }
  }

  return {
    versao: bruto.v,
    geradoEm: bruto.geradoEm,
    coletas,
    itens,
    temClube,
  }
}

export function parsearTextoIndiceBusca(texto: string): IndiceBusca {
  let json: unknown
  try {
    json = JSON.parse(texto)
  } catch {
    throw new Error('indice_json_corrompido')
  }
  return parsearIndiceBusca(json)
}

/**
 * Resolve preço, mercado, data, selo e economia de um item nos 3 modos de clube
 * com paridade exata em relação a ProductCard.tsx + calculos.ts.
 */
export function resolverExibicaoItem(
  item: ItemIndiceBusca,
  modo: ModoClube,
  hoje: string | null = null,
): ExibicaoItemIndice {
  if (!item.ofertasClube) {
    if (item.minNormal === null || !item.minMercadoId) {
      return {
        destaque: null,
        menorComparacao: null,
        maiorComparacao: null,
        qtdMercados: item.qtdMercados,
        temClubeValido: false,
      }
    }
    const destaque: DestaqueExibicao = {
      preco: item.minNormal,
      precoNormal: item.minNormal,
      marketId: item.minMercadoId,
      coletadoEm: item.minNormalColetadoEm ?? SEM_DATA,
      clube: null,
    }
    return {
      destaque,
      menorComparacao: { preco: item.minNormal, marketId: item.minMercadoId, temClube: false },
      maiorComparacao: item.maxNormal,
      qtdMercados: item.qtdMercados,
      temClubeValido: false,
    }
  }

  // Ofertas com clube passam exatamente pela mesma lógica de ProductCard.tsx
  const lista = item.ofertasClube.map((p) =>
    hoje && p.club?.until && p.club.until < hoje ? { ...p, club: undefined } : p,
  )
  const soClube = precosComClube(lista, 'so-clube')
  const modoComparacao: ModoClube = modo === 'sem-clube' ? 'sem-clube' : 'todos'
  const precos = precosComClube(lista, modoComparacao)
  const escolhido = modo === 'so-clube' ? (soClube[0] ?? precos[0]) : precos[0]
  const clube = escolhido ? clubeDoPreco(escolhido, modo) : null
  const valor = escolhido ? precoEfetivo(escolhido, modo) : undefined
  const menor = precos[0] ? precoEfetivo(precos[0], modoComparacao) : undefined
  const maior = precos.length > 0 ? precoEfetivo(precos[precos.length - 1], modoComparacao) : null

  return {
    destaque:
      escolhido && valor !== undefined
        ? {
            preco: valor,
            precoNormal: escolhido.price,
            marketId: escolhido.marketId,
            coletadoEm: escolhido.collectedAt,
            clube,
          }
        : null,
    menorComparacao:
      precos[0] && menor !== undefined
        ? { preco: menor, marketId: precos[0].marketId, temClube: Boolean(precos[0].club && modoComparacao !== 'sem-clube') }
        : null,
    maiorComparacao: maior,
    qtdMercados: precos.length,
    temClubeValido: soClube.length > 0,
  }
}

export function buscarNoIndice(
  indice: IndiceBusca,
  opcoes: {
    q: string
    modoClube: ModoClube
    categoria: string
    ordem: OrdemBusca
    hoje?: string | null
  },
): ResultadoBuscaIndice {
  const { q, modoClube, categoria, ordem, hoje = null } = opcoes
  const palavras = semAcento(q.trim()).split(/\s+/).filter(Boolean)
  const buscaDeCarne = cortesDaBusca(q).length > 0

  const doNome =
    palavras.length === 0
      ? indice.itens
      : indice.itens.filter((item) => palavras.every((w) => casaNoNome(item.textoBusca, w, buscaDeCarne)))

  const exibicoesPorIndice = new Map<number, ExibicaoItemIndice>()
  const obterExibicao = (item: ItemIndiceBusca) => {
    let ex = exibicoesPorIndice.get(item.indice)
    if (!ex) {
      ex = resolverExibicaoItem(item, modoClube, hoje)
      exibicoesPorIndice.set(item.indice, ex)
    }
    return ex
  }

  const achados = modoClube === 'so-clube' ? doNome.filter((item) => obterExibicao(item).temClubeValido) : doNome

  const contagemPorCat = new Map<string, number>()
  for (const item of achados) {
    contagemPorCat.set(item.categoryId, (contagemPorCat.get(item.categoryId) ?? 0) + 1)
  }
  const categoriasDoResultado = [...contagemPorCat.entries()].map(([id, qtd]) => ({ id, qtd }))

  const filtrados: ResultadoItemBusca[] = (
    categoria === 'todas' ? achados : achados.filter((item) => item.categoryId === categoria)
  ).map((item) => ({ item, exibicao: obterExibicao(item) }))

  filtrados.sort((a, b) => {
    const aPreco = a.exibicao.destaque?.preco ?? null
    const bPreco = b.exibicao.destaque?.preco ?? null
    if ((aPreco === null) !== (bPreco === null)) return aPreco === null ? 1 : -1
    if (ordem === 'menor') return (aPreco ?? 0) - (bPreco ?? 0)
    if (ordem === 'relevancia' && a.item.qtdMercados !== b.item.qtdMercados) {
      return b.item.qtdMercados - a.item.qtdMercados
    }
    if (ordem === 'nome') return a.item.name.localeCompare(b.item.name, 'pt-BR')
    return 0
  })

  return {
    achados,
    filtrados,
    totalPorNome: doNome.length,
    categoriasDoResultado,
  }
}

// ---------- Cache local + revalidação na visita seguinte ----------

export interface EstadoCarregamentoIndice {
  indice: IndiceBusca
  origem: 'rede' | 'cache'
  revalidando: boolean
}

let memoria: EstadoCarregamentoIndice | null = null
let textoEmMemoria: string | null = null
let promessaCarga: Promise<EstadoCarregamentoIndice> | null = null
const ouvintesIndice = new Set<(estado: EstadoCarregamentoIndice) => void>()

function notificarOuvintes(estado: EstadoCarregamentoIndice) {
  for (const cb of ouvintesIndice) cb(estado)
}

export function assinarAtualizacoesIndice(cb: (estado: EstadoCarregamentoIndice) => void): () => void {
  ouvintesIndice.add(cb)
  return () => {
    ouvintesIndice.delete(cb)
  }
}

async function lerDoCacheStorage(): Promise<string | null> {
  if (typeof caches === 'undefined') return null
  try {
    const cache = await caches.open(NOME_CACHE_INDICE)
    const resposta = await cache.match(URL_INDICE_BUSCA)
    if (!resposta) return null
    return await resposta.text()
  } catch {
    return null
  }
}

async function salvarNoCacheStorage(texto: string): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    const cache = await caches.open(NOME_CACHE_INDICE)
    await cache.put(
      URL_INDICE_BUSCA,
      new Response(texto, {
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
    )
  } catch {
    // armazenamento indisponível ou bloqueado: segue só em memória
  }
}

async function buscarValidarESalvarDaRede(): Promise<{ indice: IndiceBusca; texto: string }> {
  const texto = await requisitarIndiceBuscaTexto()
  const indice = parsearTextoIndiceBusca(texto)
  await salvarNoCacheStorage(texto)
  return { indice, texto }
}

/**
 * Carrega o índice compacto:
 * - Se há cópia válida em cache, entrega de imediato (com a data daquela base) e revalida na rede em segundo plano.
 * - Se não há cache, baixa na rede (reaproveitando o prefetch do foco/toque), valida e grava no cache.
 * - Se falhar ou vier corrompido, rejeita sem nunca baixar products.json/prices.json.
 */
export function carregarIndiceBusca(): Promise<EstadoCarregamentoIndice> {
  if (memoria) return Promise.resolve(memoria)
  if (promessaCarga) return promessaCarga

  promessaCarga = (async () => {
    const textoCache = await lerDoCacheStorage()
    if (textoCache) {
      try {
        const indiceCache = parsearTextoIndiceBusca(textoCache)
        textoEmMemoria = textoCache
        memoria = { indice: indiceCache, origem: 'cache', revalidando: true }

        // Revalida em segundo plano na visita seguinte; se vier versão nova, atualiza a tela.
        void buscarValidarESalvarDaRede()
          .then(({ indice: novoIndice, texto: novoTexto }) => {
            limparPrefetchIndiceBusca()
            textoEmMemoria = novoTexto
            memoria = { indice: novoIndice, origem: 'rede', revalidando: false }
            notificarOuvintes(memoria)
          })
          .catch(() => {
            limparPrefetchIndiceBusca()
            if (memoria) {
              memoria = { ...memoria, revalidando: false }
              notificarOuvintes(memoria)
            }
          })

        return memoria
      } catch {
        // cache corrompido: ignora e busca na rede
      }
    }

    try {
      const { indice, texto } = await buscarValidarESalvarDaRede()
      textoEmMemoria = texto
      memoria = { indice, origem: 'rede', revalidando: false }
      return memoria
    } catch (erro) {
      limparPrefetchIndiceBusca()
      promessaCarga = null
      throw erro
    }
  })()

  return promessaCarga
}

export function obterIndiceEmMemoria(): EstadoCarregamentoIndice | null {
  return memoria
}

export function resetarIndiceParaTeste(): void {
  memoria = null
  textoEmMemoria = null
  promessaCarga = null
  limparPrefetchIndiceBusca()
}

export function temTextoIndiceEmMemoria(): boolean {
  return textoEmMemoria !== null
}
