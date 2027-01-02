import type { CardMavi, OperacaoEditarLista, PedidoConversa, RespostaConversa } from '../../mavi/contratos'

export type CardLista = Extract<CardMavi, { tipo: 'lista' }>
export type CardTotais = Extract<CardMavi, { tipo: 'totais' }>
export type PedidoDoPainel = Omit<PedidoConversa, 'versao' | 'idMensagem' | 'sessaoId'>
export type AcaoNaLista =
  OperacaoEditarLista | ({ tipo: 'escolher_opcao' } & NonNullable<PedidoConversa['escolha']>)

export interface MensagemChat {
  id: string
  autor: 'pessoa' | 'mavi'
  texto: string
}

export interface OpcoesDoPedido {
  /** Ação pelo cupom: o resultado já aparece nele, e a conversa fica só para mensagem. */
  silencioso?: boolean
  mostrarComparacao?: boolean
  /** "Começar do zero" decide a lista atual por conta própria depois da resposta. */
  manterListaAtual?: boolean
}

export type EnviarPedido = (
  pedido: PedidoDoPainel,
  opcoes?: OpcoesDoPedido,
) => Promise<RespostaConversa | null>
