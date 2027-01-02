// Preço estimado da linha: menor preço conhecido do item equivalente, lido do índice compacto
// da busca (public/dados/busca-indice.json), que sai da mesma base da comparação.

import marketsJson from '../data/markets.json'
import type { IndiceBusca, ItemIndiceBusca } from '../indice-busca'
import type { Product } from '../types'
import { arredondarCentavos } from './calculos'
import { criarPareador, embalagensDaLinha } from './equivalente'
import type { Pareador, Sugestao } from './equivalente'
import type { ItemListaGenerica } from './tipos'

export interface Estimativa {
  subtotal: number
  unitario: number
  produtoId: string
  produtoNome: string
  mercadoNome: string
  /** Endereço do site do mercado, de onde a coleta lê o preço. */
  fonte: string
  coletadoEm: string
}

export interface Estimador {
  estimar: (item: ItemListaGenerica) => Estimativa | null
  sugerir: (texto: string) => Sugestao[]
}

const MERCADO_POR_ID = new Map(marketsJson.map((mercado) => [mercado.id, mercado]))

/** "1,5 l" -> 1.5 e "l". A base usa o mesmo par em Product.quantity/quantityUnit. */
export function lerTamanhoDoIndice(unidade: string): { quantity: number; quantityUnit: string } {
  const lido = /^([\d.,]+)\s*([a-z]+)$/i.exec(unidade.trim())
  if (!lido) return { quantity: 0, quantityUnit: '' }
  const quantity = Number(lido[1].replace(',', '.'))
  return { quantity: Number.isFinite(quantity) ? quantity : 0, quantityUnit: lido[2] }
}

function paraProduto(item: ItemIndiceBusca): Product {
  return {
    id: item.id,
    name: item.name,
    brand: item.brand,
    ean: null,
    unit: item.unit,
    categoryId: item.categoryId,
    ...lerTamanhoDoIndice(item.unit),
  }
}

export function pareadorDoIndice(indice: IndiceBusca): Pareador {
  const comPreco = indice.itens.filter((item) => item.minNormal !== null && item.minMercadoId !== null)
  const porId = new Map(comPreco.map((item) => [item.id, item]))
  return criarPareador({
    produtos: comPreco.map(paraProduto),
    qtdMercados: (id) => porId.get(id)?.qtdMercados ?? 0,
    menorOferta: (id) => {
      const item = porId.get(id)
      if (!item || item.minNormal === null || !item.minMercadoId || !item.minNormalColetadoEm) return null
      return { preco: item.minNormal, mercadoId: item.minMercadoId, coletadoEm: item.minNormalColetadoEm }
    },
  })
}

export function criarEstimador(indice: IndiceBusca): Estimador {
  const pareador = pareadorDoIndice(indice)
  return {
    sugerir: pareador.sugerir,
    estimar(item) {
      const equivalente = pareador.achar(item)
      if (!equivalente) return null
      const embalagens = embalagensDaLinha(item.quantidade, item.unidade, equivalente.tamanho)
      const oferta = pareador.menorOferta(equivalente.produtoId)
      const mercado = oferta && MERCADO_POR_ID.get(oferta.mercadoId)
      // Sem mercado, fonte e data não há como exibir o preço (regra permanente do AGENTS.md).
      if (embalagens === null || !oferta || !mercado) return null
      return {
        subtotal: arredondarCentavos(oferta.preco * embalagens),
        unitario: oferta.preco,
        produtoId: equivalente.produtoId,
        produtoNome: equivalente.nome,
        mercadoNome: mercado.shortName,
        fonte: new URL(mercado.website).hostname.replace(/^www\./, ''),
        coletadoEm: oferta.coletadoEm,
      }
    },
  }
}
