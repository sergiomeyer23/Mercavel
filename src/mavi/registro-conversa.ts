import pacote from '../../package.json'
import type { IntencaoMavi } from './classificador-intencao'
import type {
  EstadoMavi,
  ItemBarrado,
  LinhaCard,
  LinhaMavi,
  PedidoConversa,
  RespostaConversa,
} from './contratos'
import type { InterpretacaoMensagem, MedicaoConversa, RastroConversa } from './rastro-conversa'
import { ehIdDeSessao } from './sessao-anonima'

// Monta a linha de `mavi_conversas` (supabase/schema.sql): o que a pessoa disse,
// o que o motor entendeu e o que ele fez. Função pura; quem grava é
// gravacao-conversa.ts. Campos em snake_case porque viram coluna e chave de jsonb.

/** Suba o número quando mudar regra de interpretação, para separar os registros no dataset. */
const REVISAO_DO_MOTOR = 'regras-3'
export const VERSAO_MOTOR_MAVI = `${pacote.version}+${REVISAO_DO_MOTOR}`

interface MedidaRegistrada {
  valor: number
  unidade: string
}

export interface InterpretacaoRegistrada {
  origem: InterpretacaoMensagem['origem']
  acao: InterpretacaoMensagem['acao']
  subtipo: string | null
  itens: {
    termo: string
    texto_original: string | null
    quantidade: number
    unidade: string
    medida: MedidaRegistrada | null
    marca: string | null
    restricoes: string[]
  }[]
  alvo_termo: string | null
  nova_quantidade: number | null
  nova_unidade: string | null
  termos_negados: string[]
  confianca: number | null
}

export interface LinhaRegistrada {
  termo: string
  /** 'sem_preco' é o que entrou sem casado no catálogo; o barrado fica em `barrados`. */
  estado: LinhaMavi['estado']['tipo']
  /** Null enquanto a pessoa não escolheu (ambíguo), em corte por quilo e em item sem preço. */
  produto_id: string | null
  rotulo: string
  quantidade: number
  unidade: string
  opcoes: { produto_id: string; rotulo: string }[]
}

export interface DesfechoRegistrado {
  entraram: LinhaRegistrada[]
  alterados: (LinhaRegistrada & { quantidade_anterior: number; produto_id_anterior: string | null })[]
  removidos: string[]
  barrados: ItemBarrado[]
  avisos: string[]
  resposta: string
  medicao?: MedicaoRegistrada
  /**
   * Veredito do filtro de registro (filtro-registro.ts), quando ele mascarou
   * dado pessoal. A trigger da seção 10 do schema lê este campo e grava a
   * linha como revisao='filtrada' com este motivo: a chave pública não tem
   * permissão de escrita nas colunas `revisao`/`motivo_filtro`.
   */
  filtro?: { motivos: string }
}

/** Tokens null quando nenhum modelo respondeu: não é zero, é "não se aplica". */
export interface MedicaoRegistrada {
  latencia_ms: number
  origem_plano: MedicaoConversa['origemPlano']
  tokens_entrada: number | null
  tokens_saida: number | null
}

export interface RegistroConversa {
  sessao_id: string | null
  mensagem: string
  intencao: IntencaoMavi
  interpretacao: InterpretacaoRegistrada
  desfecho: DesfechoRegistrado
  versao_motor: string
  versao_base: string
}

function registrarInterpretacao(lida: InterpretacaoMensagem): InterpretacaoRegistrada {
  const { origem, acao, subtipo, itens, parser } = lida
  return {
    origem,
    acao,
    subtipo,
    itens: itens.map((item) => ({
      termo: item.termo,
      texto_original: item.textoOriginal ?? null,
      quantidade: item.quantidadeCompra,
      unidade: item.unidadeCompra,
      medida: item.tamanhoEmbalagem,
      marca: item.marca,
      restricoes: item.restricoes,
    })),
    // Em 'conversa' o parser usa alvoTermo para o subtipo do papo, que não é alvo da lista.
    alvo_termo: acao === 'conversa' ? null : (parser?.alvoTermo ?? null),
    nova_quantidade: parser?.novaQuantidade ?? null,
    nova_unidade: parser?.novaUnidade ?? null,
    termos_negados: parser?.termosNegados ?? [],
    confianca: parser?.confianca ?? null,
  }
}

const produtoDaLinha = ({ estado }: LinhaMavi): string | null =>
  estado.tipo === 'resolvido' ? estado.produtoId : null

function registrarLinha(linha: LinhaMavi, card: LinhaCard | undefined): LinhaRegistrada {
  return {
    termo: linha.pedido.termo,
    estado: linha.estado.tipo,
    produto_id: produtoDaLinha(linha),
    rotulo: card?.rotulo ?? linha.pedido.termo,
    quantidade: linha.pedido.quantidadeCompra,
    unidade: linha.pedido.unidadeCompra,
    opcoes: (card?.opcoes ?? []).map(({ produtoId, rotulo }) => ({ produto_id: produtoId, rotulo })),
  }
}

function mudou(antes: LinhaMavi, depois: LinhaMavi): boolean {
  return (
    antes.pedido.termo !== depois.pedido.termo ||
    antes.pedido.quantidadeCompra !== depois.pedido.quantidadeCompra ||
    antes.pedido.unidadeCompra !== depois.pedido.unidadeCompra ||
    antes.estado.tipo !== depois.estado.tipo ||
    produtoDaLinha(antes) !== produtoDaLinha(depois)
  )
}

function registrarDesfecho(
  anterior: EstadoMavi,
  resposta: RespostaConversa,
  barrados: ItemBarrado[],
): DesfechoRegistrado {
  const cards = resposta.cards.flatMap((card) => (card.tipo === 'lista' ? card.linhas : []))
  const cardPorId = new Map(cards.map((card) => [card.linhaId, card]))
  const antesPorId = new Map(anterior.linhas.map((linha) => [linha.pedido.linhaId, linha]))
  const idsDepois = new Set(resposta.estado.linhas.map((linha) => linha.pedido.linhaId))

  const entraram: DesfechoRegistrado['entraram'] = []
  const alterados: DesfechoRegistrado['alterados'] = []
  for (const linha of resposta.estado.linhas) {
    const registrada = registrarLinha(linha, cardPorId.get(linha.pedido.linhaId))
    const antes = antesPorId.get(linha.pedido.linhaId)
    if (!antes) {
      entraram.push(registrada)
      continue
    }
    if (!mudou(antes, linha)) continue
    alterados.push({
      ...registrada,
      quantidade_anterior: antes.pedido.quantidadeCompra,
      produto_id_anterior: produtoDaLinha(antes),
    })
  }
  return {
    entraram,
    alterados,
    removidos: anterior.linhas
      .filter((linha) => !idsDepois.has(linha.pedido.linhaId))
      .map((linha) => linha.pedido.termo),
    barrados,
    avisos: resposta.avisos,
    resposta: resposta.texto,
  }
}

const registrarMedicao = (medicao: MedicaoConversa): MedicaoRegistrada => ({
  latencia_ms: medicao.latenciaMs,
  origem_plano: medicao.origemPlano,
  tokens_entrada: medicao.tokensEntrada,
  tokens_saida: medicao.tokensSaida,
})

/** Null quando não houve mensagem interpretada: recálculo, clique, texto vazio ou Mavi desligada. */
export function montarRegistro(
  pedido: PedidoConversa,
  resposta: RespostaConversa,
  { interpretacao, estadoAnterior, barrados, medicao }: RastroConversa,
): RegistroConversa | null {
  if (!interpretacao || !estadoAnterior || !pedido.mensagem) return null
  return {
    // Só UUID: texto livre neste campo poderia trazer e-mail ou nome.
    sessao_id: ehIdDeSessao(pedido.sessaoId) ? pedido.sessaoId : null,
    mensagem: pedido.mensagem,
    intencao: interpretacao.intencao,
    interpretacao: registrarInterpretacao(interpretacao),
    desfecho: {
      ...registrarDesfecho(estadoAnterior, resposta, barrados),
      ...(medicao ? { medicao: registrarMedicao(medicao) } : {}),
    },
    versao_motor: VERSAO_MOTOR_MAVI,
    versao_base: resposta.versaoBase,
  }
}
