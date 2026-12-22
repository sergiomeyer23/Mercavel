// "Baixou de verdade": separa a queda de preço real da promoção que só desfaz um aumento.
//
// A régua compara o preço de hoje com o MENOR preço que o mesmo mercado cobrou antes desta semana (até 30
// dias de histórico), e não com o último preço. Assim, produto que subiu de 10 pra 15 e "caiu" pra 9,90
// não entra (a queda de verdade é de 1%), nem a promoção que vai e volta no mesmo valor.
import { DIAS_DO_HISTORICO, diaDeBrasilia, somarDias } from './historico'
import type { HistoricoDoProduto, Ponto } from './historico'
import type { Price, Product } from './types'

export const DIAS_DA_QUEDA = 7
export const QUEDA_MINIMA = 0.1
/** com menos dias de histórico não dá pra dizer que o preço baixou de verdade */
export const DIAS_MINIMOS = 14
/** coleta mais velha que isso não entra: o preço pode já ter mudado */
export const DIAS_DA_COLETA = 3
/** queda maior que isso costuma ser erro de coleta ou embalagem trocada, e não oferta */
export const QUEDA_SUSPEITA = 0.7

export interface QuedaDoPreco {
  /** menor preço do mercado antes desta semana */
  antes: number
  agora: number
  /** 0,25 = 25% abaixo do menor preço anterior */
  queda: number
  /** dia em que o preço de hoje começou a valer */
  desde: string
  /** quantos dias de histórico sustentam a comparação */
  diasVistos: number
}

const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000)

/** A queda de um produto em um mercado, ou null quando ela não é de verdade. `hoje` é o dia da coleta. */
export function quedaDeVerdade(pontos: Ponto[] | undefined, precoAtual: number, hoje: string): QuedaDoPreco | null {
  const ultimo = pontos?.at(-1)
  // o histórico tem que terminar no preço que o site mostra
  if (!pontos || !ultimo || ultimo[1] !== precoAtual) return null
  const inicioDaSemana = somarDias(hoje, -DIAS_DA_QUEDA)
  const [desde] = ultimo
  if (desde <= inicioDaSemana) return null

  const antigos = pontos.filter(([dia, preco]) => dia <= inicioDaSemana && preco !== null)
  if (antigos.length === 0) return null
  const inicioDaJanela = somarDias(hoje, 1 - DIAS_DO_HISTORICO)
  const primeiroDia = antigos[0][0] < inicioDaJanela ? inicioDaJanela : antigos[0][0]
  const diasVistos = diasEntre(primeiroDia, hoje) + 1
  if (diasVistos < DIAS_MINIMOS) return null

  const precos = pontos.flatMap(([, preco]) => (preco === null ? [] : [preco]))
  // já custou menos nesta mesma semana: não é o melhor momento
  if (precoAtual > Math.min(...precos)) return null

  const antes = Math.min(...antigos.map(([, preco]) => preco as number))
  const queda = 1 - precoAtual / antes
  if (queda < QUEDA_MINIMA || queda > QUEDA_SUSPEITA) return null
  return { antes, agora: precoAtual, queda, desde, diasVistos }
}

/** Uma linha da página: só o que a tela mostra, porque ela não baixa a base de preços. */
export interface Queda extends QuedaDoPreco {
  produto: Product
  marketId: string
  coleta: string
  /** outro mercado que, mesmo sem baixar, cobra menos hoje */
  maisBarato: { marketId: string; preco: number } | null
}

export function listarQuedas(
  produtos: Product[],
  precosDe: (productId: string) => Price[],
  historicoDe: (productId: string) => HistoricoDoProduto | undefined,
  hoje: string,
): Queda[] {
  const limiteDaColeta = somarDias(hoje, -DIAS_DA_COLETA)
  const quedas: Queda[] = []
  for (const produto of produtos) {
    const historico = historicoDe(produto.id)
    if (!historico) continue
    const precos = precosDe(produto.id)
    const menor = precos.length > 0 ? precos.reduce((a, b) => (b.price < a.price ? b : a)) : null
    for (const p of precos) {
      const coleta = diaDeBrasilia(p.collectedAt)
      if (coleta < limiteDaColeta) continue
      const queda = quedaDeVerdade(historico[p.marketId], p.price, coleta)
      if (!queda) continue
      quedas.push({
        ...queda,
        produto,
        marketId: p.marketId,
        coleta,
        maisBarato: menor && menor.price < p.price ? { marketId: menor.marketId, preco: menor.price } : null,
      })
    }
  }
  return quedas.sort((a, b) => b.queda - a.queda || a.produto.id.localeCompare(b.produto.id))
}

/** Quantos preços caíram 10% ou mais nesta semana olhando só pro preço anterior (a conta que engana). */
export function contarQuedasAparentes(
  produtos: Product[],
  precosDe: (productId: string) => Price[],
  historicoDe: (productId: string) => HistoricoDoProduto | undefined,
  hoje: string,
): number {
  const limiteDaColeta = somarDias(hoje, -DIAS_DA_COLETA)
  let total = 0
  for (const produto of produtos) {
    const historico = historicoDe(produto.id)
    if (!historico) continue
    for (const p of precosDe(produto.id)) {
      const coleta = diaDeBrasilia(p.collectedAt)
      const pontos = (historico[p.marketId] ?? []).filter(([, preco]) => preco !== null)
      const ultimo = pontos.at(-1)
      const anterior = pontos.at(-2)?.[1]
      if (coleta < limiteDaColeta || !ultimo || !anterior || ultimo[1] !== p.price) continue
      if (ultimo[0] > somarDias(coleta, -DIAS_DA_QUEDA) && 1 - p.price / anterior >= QUEDA_MINIMA) total++
    }
  }
  return total
}

/**
 * As melhores da semana, pra mandar no WhatsApp: só onde o produto está mais barato na cidade, um item
 * por família (as três primeiras palavras do nome) e no máximo 3 por mercado, pra lista não virar
 * dez sabores do mesmo iogurte.
 */
export function listaDaSemana(quedas: Queda[], quantas = 10, porMercado = 3): Queda[] {
  const familias = new Set<string>()
  const noMercado = new Map<string, number>()
  const lista: Queda[] = []
  for (const q of quedas) {
    if (lista.length === quantas) break
    if (q.maisBarato) continue
    const familia = q.produto.name.toLowerCase().split(/\s+/).slice(0, 3).join(' ')
    const n = noMercado.get(q.marketId) ?? 0
    if (familias.has(familia) || n >= porMercado) continue
    familias.add(familia)
    noMercado.set(q.marketId, n + 1)
    lista.push(q)
  }
  return lista
}
