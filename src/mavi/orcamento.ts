import type { BaseMavi } from './base'
import type { EstadoMavi, ItemParser, LinhaMavi } from './contratos'
import { linhaCard } from './ferramentas'
import { adicionarItens, pedidoDoItem } from './portao-existencia'
import { resolverPedido } from './resolucao-canonica'

// Contas pelo menor preço de cada item, cada um no seu mercado. É estimativa de
// montagem; o total de compra num mercado só continua sendo o de compararTotal.

export interface ResumoDePrecos {
  totalCentavos: number
  /** Mercados de onde saíram os menores preços, na ordem da lista. */
  mercados: string[]
  coletaMaisAntiga: string | null
}

interface MenorPreco {
  centavos: number
  mercado: string
  coletadoEm: string
}

function menorPrecoDaLinha(base: BaseMavi, linha: LinhaMavi, agora: Date): MenorPreco | null {
  const { menorOferta, ofertasPorKg } = linhaCard(base, linha, agora)
  const corte = ofertasPorKg[0]
  if (corte) {
    return { centavos: corte.subtotalCentavos, mercado: corte.mercadoNome, coletadoEm: corte.coletadoEm }
  }
  if (!menorOferta) return null
  return {
    centavos: Math.round(menorOferta.precoCentavos * linha.pedido.quantidadeCompra),
    mercado: menorOferta.mercadoNome,
    coletadoEm: menorOferta.coletadoEm,
  }
}

export function resumirMenoresPrecos(base: BaseMavi, linhas: LinhaMavi[], agora: Date): ResumoDePrecos {
  const precos = linhas.flatMap((linha) => menorPrecoDaLinha(base, linha, agora) ?? [])
  return {
    totalCentavos: precos.reduce((soma, { centavos }) => soma + centavos, 0),
    mercados: [...new Set(precos.map(({ mercado }) => mercado))],
    coletaMaisAntiga:
      precos
        .map(({ coletadoEm }) => coletadoEm)
        .filter(Boolean)
        .sort()[0] ?? null,
  }
}

export interface MontagemComOrcamento extends ResumoDePrecos {
  estado: EstadoMavi
  incluidos: string[]
  fora: { rotulo: string; motivo: string }[]
}

const SEM_PRECO_NA_BASE = 'sem preço na base'

function motivoSemPreco({ estado }: LinhaMavi): string {
  if (estado.tipo === 'nao_encontrado') return 'não encontrei no Mercavel'
  if (estado.tipo === 'ambiguo') return 'tem mais de uma opção, preciso que você escolha'
  return SEM_PRECO_NA_BASE
}

/**
 * Inclui na ordem do pedido o que couber. O que já está na lista gasta o teto primeiro,
 * senão a lista passaria do valor sem ninguém avisar. Primeiro item que sozinho já não
 * cabe encerra a montagem: a pessoa decide se troca o item ou sobe o valor.
 */
export function montarComOrcamento(
  base: BaseMavi,
  estado: EstadoMavi,
  itens: ItemParser[],
  tetoCentavos: number,
  { agora = new Date(), idMensagem = 'orcamento' }: { agora?: Date; idMensagem?: string } = {},
): MontagemComOrcamento {
  const incluidos: string[] = []
  const fora: MontagemComOrcamento['fora'] = []
  let atual = structuredClone(estado)
  let gasto = resumirMenoresPrecos(base, atual.linhas, agora).totalCentavos
  let primeiroNaoCoube: string | null = null

  itens.forEach((item, indice) => {
    const linha = resolverPedido(base, pedidoDoItem(item, 'orcamento', item.termo))
    const rotulo = item.termo
    const preco = menorPrecoDaLinha(base, linha, agora)
    if (!preco) {
      fora.push({ rotulo, motivo: motivoSemPreco(linha) })
      return
    }
    if (primeiroNaoCoube) {
      fora.push({ rotulo, motivo: `parei em ${primeiroNaoCoube}, que já não cabe` })
      return
    }
    if (gasto + preco.centavos > tetoCentavos) {
      if (incluidos.length === 0) primeiroNaoCoube = rotulo
      fora.push({ rotulo, motivo: 'não cabe no valor' })
      return
    }
    const adicao = adicionarItens(base, atual, [item], `${idMensagem}-o${indice}`, item.termo)
    if (adicao.entraram === 0) {
      fora.push({ rotulo, motivo: 'a lista está cheia' })
      return
    }
    atual = adicao.estado
    gasto += preco.centavos
    incluidos.push(rotulo)
  })
  return { estado: atual, incluidos, fora, ...resumirMenoresPrecos(base, atual.linhas, agora) }
}
