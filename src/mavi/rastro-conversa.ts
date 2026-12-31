import { normalizarTexto } from './base'
import type { IntencaoMavi } from './classificador-intencao'
import type { AcaoParser, EstadoMavi, ItemBarrado, ItemParser, SaidaParser } from './contratos'

// O que o motor entendeu, anotado por ele mesmo enquanto processa. Reler a
// mensagem depois, fora do motor, registraria uma segunda interpretação que pode
// divergir da que montou a lista, e o dataset de treino ensinaria a errada.

export interface InterpretacaoMensagem {
  intencao: IntencaoMavi
  /** Quem decidiu: classificador de papo, nome exato do catálogo ou parser de regras. */
  origem: 'classificador' | 'nome_exato' | 'regras'
  acao: AcaoParser
  subtipo: string | null
  itens: ItemParser[]
  parser: SaidaParser | null
}

export interface RastroConversa {
  interpretacao: InterpretacaoMensagem | null
  /** A lista já revalidada, como estava antes desta mensagem. */
  estadoAnterior: EstadoMavi | null
  barrados: ItemBarrado[]
}

export function criarRastro(): RastroConversa {
  return { interpretacao: null, estadoAnterior: null, barrados: [] }
}

const INTENCAO_DA_ACAO: Record<AcaoParser, IntencaoMavi> = {
  conversa: 'papo',
  faq: 'pergunta',
  maiores_diferencas: 'pergunta',
  comparar_total: 'pergunta',
  buscar_produto: 'pergunta',
  comparar_produto: 'pergunta',
  montar_lista: 'pedido_produto',
  adicionar: 'pedido_produto',
  remover: 'comando_lista',
  trocar: 'comando_lista',
  mudar_quantidade: 'comando_lista',
  fora_escopo: 'indefinido',
  nao_entendi: 'indefinido',
}

export function interpretacaoDoPapo(subtipo: string | null): InterpretacaoMensagem {
  return { intencao: 'papo', origem: 'classificador', acao: 'conversa', subtipo, itens: [], parser: null }
}

export function interpretacaoDoNomeExato(mensagem: string): InterpretacaoMensagem {
  const item: ItemParser = {
    termo: normalizarTexto(mensagem),
    textoOriginal: mensagem,
    quantidadeCompra: 1,
    unidadeCompra: 'un',
    marca: null,
    tamanhoEmbalagem: null,
    restricoes: [],
    confianca: 1,
  }
  return {
    intencao: 'pedido_produto',
    origem: 'nome_exato',
    acao: 'adicionar',
    subtipo: null,
    itens: [item],
    parser: null,
  }
}

export function interpretacaoDasRegras(parser: SaidaParser): InterpretacaoMensagem {
  const { acao, itens, alvoTermo, faqId } = parser
  // O parser trata "limpa a lista" como conversa, mas ela muda a lista: é comando.
  const limpaLista = acao === 'conversa' && alvoTermo === 'limpar_lista'
  return {
    intencao: limpaLista ? 'comando_lista' : INTENCAO_DA_ACAO[acao],
    origem: 'regras',
    acao,
    subtipo: acao === 'conversa' ? alvoTermo : faqId,
    itens,
    parser,
  }
}
