// Regras puras da lista no celular. Sem DOM, localStorage nem rede.

import { arredondarCentavos, limparQuantidade, parsearPrecoBr, subtotalGondolaItem } from './calculos'
import type { Estimativa } from './estimativa'
import { LIMITES_COMPRA } from './tipos'
import type { ItemListaGenerica, ModoPrecoItem, UnidadeItem } from './tipos'

/** Unidades em que meia medida existe; nas demais, a quantidade é inteira e começa em 1. */
const UNIDADES_FRACIONAVEIS: ReadonlySet<UnidadeItem> = new Set<UnidadeItem>(['kg', 'L', 'g', 'ml', 'dz'])

export function aceitaDecimal(unidade: UnidadeItem = 'un'): boolean {
  return UNIDADES_FRACIONAVEIS.has(unidade)
}

/** Mesmo passo da tela atual: inteiro anda de 1 em 1; quantidade já fracionada, de 0,5 em 0,5. */
export function proximaQuantidade(quantidade: number, direcao: 1 | -1): number {
  const fracionada = !Number.isInteger(quantidade)
  const passo = fracionada ? 0.5 : 1
  return limparQuantidade(Math.max(passo, quantidade + passo * direcao))
}

/** null = texto inválido para a unidade: quem chama mantém a quantidade anterior. */
export function lerQuantidade(texto: string, unidade: UnidadeItem = 'un'): number | null {
  const limpo = texto.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null
  const valor = Number(limpo)
  if (valor <= 0 || valor > LIMITES_COMPRA.maxQuantidade) return null
  if (!Number.isInteger(valor) && !aceitaDecimal(unidade)) return null
  const quantidade = arredondarCentavos(valor)
  return quantidade > 0 ? quantidade : null
}

export type LeituraDePreco = { tipo: 'vazio' } | { tipo: 'invalido' } | { tipo: 'valido'; valor: number }

export function lerPrecoDigitado(texto: string): LeituraDePreco {
  if (!texto.replace(/R\$/gi, '').trim()) return { tipo: 'vazio' }
  const valor = parsearPrecoBr(texto)
  return valor === null ? { tipo: 'invalido' } : { tipo: 'valido', valor }
}

type ItemComPreco = Pick<ItemListaGenerica, 'quantidade' | 'precoGondola' | 'modoPreco'>

/** Valor do campo na representação pedida, sem mexer no subtotal; null quando não há preço. */
export function precoNoModo(item: ItemComPreco, modo: ModoPrecoItem): number | null {
  if (item.precoGondola === null) return null
  if (modo === item.modoPreco) return item.precoGondola
  const subtotal = subtotalGondolaItem(item)
  return modo === 'total' ? subtotal : arredondarCentavos(subtotal / limparQuantidade(item.quantidade))
}

/**
 * Troca por un <-> total. Quando o arredondamento mudaria o subtotal (R$ 10,00 ÷ 3), o item fica
 * como está e só a exibição do campo muda: alternar nunca altera quanto o item custa.
 */
export function alternarModoPreco<T extends ItemComPreco>(item: T, modo: ModoPrecoItem): T {
  if (modo === item.modoPreco) return item
  const trocado = { ...item, modoPreco: modo, precoGondola: precoNoModo(item, modo) }
  return subtotalGondolaItem(trocado) === subtotalGondolaItem(item) ? trocado : item
}

export type PrecoDaLinha =
  | { tipo: 'informado'; subtotal: number }
  | { tipo: 'estimado'; subtotal: number; estimativa: Estimativa }
  | { tipo: 'sem-preco' }

/** O preço digitado pela pessoa prevalece sobre qualquer estimativa. */
export function precoDaLinha(item: ItemListaGenerica, estimativa: Estimativa | null): PrecoDaLinha {
  if (item.precoGondola !== null) return { tipo: 'informado', subtotal: subtotalGondolaItem(item) }
  if (estimativa) return { tipo: 'estimado', subtotal: estimativa.subtotal, estimativa }
  return { tipo: 'sem-preco' }
}

export interface ResumoDaLista {
  totalItens: number
  pegos: number
  total: number
  totalPegos: number
  semPreco: number
  rotuloTotal: 'Total estimado' | 'Total da lista'
}

export function resumirLista(
  itens: readonly ItemListaGenerica[],
  precoDe: (item: ItemListaGenerica) => PrecoDaLinha,
): ResumoDaLista {
  let total = 0
  let totalPegos = 0
  let pegos = 0
  let semPreco = 0
  let todosInformados = true
  for (const item of itens) {
    const preco = precoDe(item)
    if (preco.tipo !== 'informado') todosInformados = false
    if (preco.tipo === 'sem-preco') semPreco++
    const valor = preco.tipo === 'sem-preco' ? 0 : preco.subtotal
    total += valor
    if (!item.pego) continue
    pegos++
    totalPegos += valor
  }
  return {
    totalItens: itens.length,
    pegos,
    total: arredondarCentavos(total),
    totalPegos: arredondarCentavos(totalPegos),
    semPreco,
    rotuloTotal: itens.length > 0 && todosInformados ? 'Total da lista' : 'Total estimado',
  }
}

/** "Leite 1 L", "leite 1l" e "LEITE  1L" são o mesmo item. */
export function chaveDoNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(\d)\s+(?=(kg|g|mg|l|ml|un|rolos)\b)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface ResultadoDeAdicionar {
  itens: ItemListaGenerica[]
  itemId: string
  jaEstava: boolean
}

/** Repetido soma na linha existente, que volta a ficar pendente: há mais para pegar. */
export function adicionarOuSomar(
  itens: readonly ItemListaGenerica[],
  novo: ItemListaGenerica,
): ResultadoDeAdicionar {
  const chave = chaveDoNome(novo.nome)
  const existente = itens.find(
    (item) =>
      (item.unidade ?? 'un') === (novo.unidade ?? 'un') &&
      (chaveDoNome(item.nome) === chave || (!!novo.produtoId && item.produtoId === novo.produtoId)),
  )
  if (!existente) return { itens: [...itens, novo], itemId: novo.id, jaEstava: false }
  const quantidade = limparQuantidade(existente.quantidade + novo.quantidade)
  return {
    itens: itens.map((item) => (item.id === existente.id ? { ...item, quantidade, pego: false } : item)),
    itemId: existente.id,
    jaEstava: true,
  }
}

/** Desfazer devolve o item na posição em que estava. */
export function reporItem(
  itens: readonly ItemListaGenerica[],
  item: ItemListaGenerica,
  indice: number,
): ItemListaGenerica[] {
  if (itens.some((atual) => atual.id === item.id)) return [...itens]
  return [...itens.slice(0, indice), item, ...itens.slice(indice)]
}

const ESPECIFICACAO_NO_FIM = /^(.*\S)\s+(\d+(?:[.,]\d+)?\s*(?:kg|g|mg|l|ml|un|unidades?|rolos?))$/i

/** Separa a medida do fim só para desenhar em tom secundário; o texto fica como a pessoa escreveu. */
export function separarEspecificacao(nome: string): { principal: string; especificacao: string | null } {
  const lido = ESPECIFICACAO_NO_FIM.exec(nome.trim())
  return lido
    ? { principal: lido[1], especificacao: lido[2] }
    : { principal: nome.trim(), especificacao: null }
}

export function textoSemPreco(semPreco: number): string | null {
  if (semPreco === 0) return null
  return `Total estimado sem ${semPreco} ${semPreco === 1 ? 'item' : 'itens'} sem preço`
}
