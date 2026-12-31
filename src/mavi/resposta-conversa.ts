import type { BaseMavi } from './base'
import type {
  CardMavi,
  EstadoMavi,
  ExpressaoMavi,
  ItemBarrado,
  PedidoConversa,
  RespostaConversa,
} from './contratos'
import { compararTotal, linhaCard } from './ferramentas'
import type { RastroConversa } from './rastro-conversa'

export interface ContextoConversa {
  base: BaseMavi
  pedido: PedidoConversa
  agora: Date
  rastro?: RastroConversa
}

export interface ComplementoResposta {
  cards?: CardMavi[]
  modo?: RespostaConversa['modo']
  avisos?: string[]
  expressao?: ExpressaoMavi
  itensNaoEncontrados?: ItemBarrado[]
}

export function montarResposta(
  { base, pedido, agora, rastro }: ContextoConversa,
  estado: EstadoMavi,
  texto: string,
  complemento: ComplementoResposta = {},
): RespostaConversa {
  const { cards: cardsExtras = [], modo = 'deterministico', expressao: expressaoPreferida } = complemento
  const estadoFinal: EstadoMavi = {
    ...estado,
    revisao: estado.revisao + 1,
    versaoBase: base.versao,
    atualizadoEm: agora.toISOString(),
  }
  const linhas = estadoFinal.linhas.map((linha) => linhaCard(base, linha, agora))
  const totais = compararTotal(base, estadoFinal, agora)
  const cards: CardMavi[] = []
  if (linhas.length > 0) cards.push({ tipo: 'lista', linhas })
  for (const linha of linhas.filter((l) => l.estado === 'ambiguo')) {
    cards.push({ tipo: 'opcoes_item', linhaId: linha.linhaId, opcoes: linha.opcoes })
  }
  if (totais.completos.length > 0 || totais.incompletos.length > 0) {
    cards.push({ tipo: 'totais', ...totais })
  }
  cards.push(...cardsExtras)

  const avisos = new Set(complemento.avisos)
  if (linhas.some((l) => l.padraoEscolhido)) avisos.add('padrao_barato_visivel')
  if (linhas.some((l) => l.estado === 'ambiguo' || l.estado === 'nao_encontrado')) avisos.add('item_pendente')
  if (linhas.some((l) => l.estado === 'sem_preco')) avisos.add('item_sem_preco')
  if (linhas.some((l) => l.menorOferta?.coletaAntiga)) avisos.add('coleta_antiga')
  if (linhas.some((l) => l.estado === 'por_kg')) avisos.add('item_por_kg_fora_do_total')

  let expressao: ExpressaoMavi = expressaoPreferida ?? 'lista-montada'
  if (modo === 'manual') expressao = 'modo-manual'
  else if (linhas.length === 0 && !expressaoPreferida) expressao = 'lista-vazia'
  else if (linhas.some((l) => l.estado === 'ambiguo')) expressao = 'qual-voce-quer'
  else if (totais.divisao) expressao = 'achou-economia'

  const barrados = complemento.itensNaoEncontrados ?? []
  if (rastro) rastro.barrados = barrados

  return {
    versao: 1,
    idMensagem: pedido.idMensagem,
    estado: estadoFinal,
    itensNaoEncontrados: barrados.map(({ termo, alternativas }) => ({ termo, alternativas })),
    texto,
    cards,
    modo,
    expressao,
    versaoBase: base.versao,
    avisos: [...avisos],
  }
}
