import { normalizarTexto } from './base'
import type { IntencaoMavi } from './classificador-intencao'
import type { AcaoParser, EstadoMavi, ItemBarrado, ItemParser, SaidaParser } from './contratos'
import type { AcaoPlano, PlanoDeAcoes } from './plano-acoes'

// O que o motor entendeu, anotado por ele mesmo enquanto processa. Reler a
// mensagem depois, fora do motor, registraria uma segunda interpretação que pode
// divergir da que montou a lista, e o dataset de treino ensinaria a errada.

/** O plano tem ações que o parser de uma ação não conhece. */
export type AcaoRegistrada = AcaoParser | 'ocasiao' | 'orcamento' | 'desfazer' | 'esclarecer'

export interface InterpretacaoMensagem {
  intencao: IntencaoMavi
  /** Quem decidiu: classificador de papo, nome exato do catálogo, regras ou plano do modelo. */
  origem: 'classificador' | 'nome_exato' | 'regras' | 'llm'
  acao: AcaoRegistrada
  subtipo: string | null
  itens: ItemParser[]
  parser: SaidaParser | null
}

export interface MedicaoConversa {
  latenciaMs: number
  /** 'fallback': o modelo foi chamado e a resposta acabou saindo das regras. */
  origemPlano: 'regras' | 'llm' | 'fallback'
  tokensEntrada: number | null
  tokensSaida: number | null
}

export interface RastroConversa {
  interpretacao: InterpretacaoMensagem | null
  /** A lista já revalidada, como estava antes desta mensagem. */
  estadoAnterior: EstadoMavi | null
  barrados: ItemBarrado[]
  medicao?: MedicaoConversa
}

export function criarRastro(): RastroConversa {
  return { interpretacao: null, estadoAnterior: null, barrados: [] }
}

const INTENCAO_DA_ACAO: Record<AcaoParser, IntencaoMavi> = {
  conversa: 'papo',
  faq: 'pergunta',
  maiores_diferencas: 'pergunta',
  combustivel: 'pergunta',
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

const REGISTRO_DA_ACAO: Record<AcaoPlano['tipo'], { acao: AcaoRegistrada; intencao: IntencaoMavi }> = {
  adicionar: { acao: 'adicionar', intencao: 'pedido_produto' },
  remover: { acao: 'remover', intencao: 'comando_lista' },
  trocar: { acao: 'trocar', intencao: 'comando_lista' },
  mudar_quantidade: { acao: 'mudar_quantidade', intencao: 'comando_lista' },
  buscar: { acao: 'buscar_produto', intencao: 'pergunta' },
  comparar: { acao: 'comparar_total', intencao: 'pergunta' },
  total: { acao: 'comparar_total', intencao: 'pergunta' },
  categorias: { acao: 'faq', intencao: 'pergunta' },
  mercados: { acao: 'faq', intencao: 'pergunta' },
  faq: { acao: 'faq', intencao: 'pergunta' },
  papo: { acao: 'conversa', intencao: 'papo' },
  ocasiao: { acao: 'ocasiao', intencao: 'pedido_produto' },
  orcamento: { acao: 'orcamento', intencao: 'pedido_produto' },
  desfazer: { acao: 'desfazer', intencao: 'comando_lista' },
  esclarecer: { acao: 'esclarecer', intencao: 'indefinido' },
  perguntar_generico: { acao: 'esclarecer', intencao: 'pedido_produto' },
}

/** Ação e intenção são da primeira do plano; `subtipo` guarda todas: "remover+adicionar+total". */
export function interpretacaoDoPlano(plano: PlanoDeAcoes, origem: 'regras' | 'llm'): InterpretacaoMensagem {
  const [primeira] = plano
  if (!primeira) throw new Error('interpretacaoDoPlano: esperava ao menos uma ação, recebeu plano vazio')
  return {
    ...REGISTRO_DA_ACAO[primeira.tipo],
    origem,
    subtipo: primeira.tipo === 'papo' ? semNomeDePessoa(primeira.subtipo) : plano.map(({ tipo }) => tipo).join('+'),
    itens: plano.flatMap((acao) => ('itens' in acao ? acao.itens : [])),
    parser: null,
  }
}

/** O nome que a pessoa disse serve só para a resposta; o registro guarda que ela se apresentou. */
const semNomeDePessoa = (subtipo: string | null): string | null =>
  subtipo?.startsWith('nome:') ? 'nome' : subtipo

export function interpretacaoDasRegras(parser: SaidaParser): InterpretacaoMensagem {
  const { acao, itens, alvoTermo, faqId } = parser
  // O parser trata "limpa a lista" como conversa, mas ela muda a lista: é comando.
  const limpaLista = acao === 'conversa' && alvoTermo === 'limpar_lista'
  return {
    intencao: limpaLista ? 'comando_lista' : INTENCAO_DA_ACAO[acao],
    origem: 'regras',
    acao,
    subtipo: acao === 'conversa' ? semNomeDePessoa(alvoTermo) : faqId,
    itens,
    parser,
  }
}
