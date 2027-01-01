import { normalizarTexto } from './base'
import { singularizar } from './singularizar'
import { contextoDoEstado } from './contexto'
import type { EstadoMavi, ItemParser, UnidadeCompra } from './contratos'
import { lerItensDaLista, parsearItem } from './item-parser'
import type { AcaoPlano, GenericoCarneId, PlanoDeAcoes } from './plano-acoes'
import { aplicarSinonimos } from './vocabulario'

// "Frango", "carne" e "bife" sozinhos não dizem o que a pessoa quer, e o matching
// chutava: frango caía em fígado, carne num produto pronto, bife em nada. Em vez
// de chute, uma pergunta curta com opções que existem de verdade na base; a
// resposta adiciona o item certo. Mesmo mecanismo da pergunta de estilo das
// ocasiões: pergunta no plano, pendência no contexto, resposta lida no planejar.

export interface OpcaoDoGenerico {
  /** Grafias aceitas da resposta, já normalizadas, da mais longa pra mais curta. */
  chaves: string[]
  /** Termo concreto que entra na lista quando a pessoa escolhe esta opção. */
  termo: string
}

export interface GenericoCarne {
  pergunta: string
  opcoes: OpcaoDoGenerico[]
}

export const PERGUNTAS_DOS_GENERICOS: Record<GenericoCarneId, GenericoCarne> = {
  frango: {
    pergunta: 'Frango como: inteiro, peito ou coxa?',
    opcoes: [
      { chaves: ['frango inteiro', 'inteiro'], termo: 'frango inteiro' },
      {
        chaves: ['file de peito de frango', 'peito de frango', 'file de peito', 'peito', 'file'],
        termo: 'filé de peito de frango',
      },
      { chaves: ['coxa de frango', 'coxa'], termo: 'coxa de frango' },
    ],
  },
  carne: {
    pergunta: 'Carne como: moída, pra bife (patinho) ou em pedaço (acém)?',
    opcoes: [
      { chaves: ['carne moida', 'moida'], termo: 'carne moída' },
      { chaves: ['pra bife', 'para bife', 'patinho', 'bife'], termo: 'patinho' },
      {
        chaves: ['carne em pedaco', 'carne de panela', 'em pedaco', 'pedaco', 'panela', 'acem'],
        termo: 'acém',
      },
    ],
  },
  bife: {
    pergunta: 'Bife de quê: de boi (patinho), de frango (filé) ou de porco (bisteca)?',
    opcoes: [
      { chaves: ['bife de boi', 'de boi', 'boi', 'bovino', 'patinho'], termo: 'patinho' },
      { chaves: ['bife de frango', 'de frango', 'frango', 'file de frango'], termo: 'filé de frango' },
      {
        chaves: ['bife de porco', 'de porco', 'porco', 'bisteca de porco', 'bisteca'],
        termo: 'bisteca de porco',
      },
    ],
  },
}

const GENERICOS = Object.keys(PERGUNTAS_DOS_GENERICOS) as GenericoCarneId[]

/** Termos concretos que resolvem a pendência: é por eles que o executor limpa o contexto. */
export function termosDasOpcoes(generico: GenericoCarneId): string[] {
  return PERGUNTAS_DOS_GENERICOS[generico].opcoes.map((opcao) => normalizarTexto(opcao.termo))
}

/** Pergunta ou comando sobre o genérico não é pedido do genérico: o fluxo normal resolve. */
const NAO_E_PEDIDO =
  /\b(tira|tirar|remove|remover|troca|trocar|muda|mudar|quanto|quantos|quanta|quantas|preco|custa|custam|tem|vende|vendem|compara|comparar|qual|quais)\b/

export interface PedidoGenerico {
  generico: GenericoCarneId
  quantidadeCompra: number
  unidadeCompra: UnidadeCompra
  /** Outros itens da mesma frase entram direto; só o genérico espera a resposta. */
  outrosItens: ItemParser[]
}

/**
 * A frase pede um dos três genéricos (com ou sem quantidade)? "1 kg de frango"
 * também é pergunta: a quantidade fica guardada e entra com a resposta.
 */
/** "frgo", "frangos" e "bifes" são o mesmo genérico: sinônimo e singular antes de comparar. */
const genericoDoItem = (item: ItemParser): GenericoCarneId | null => {
  const termo = singularizar(aplicarSinonimos(item.termo))
  return (GENERICOS as string[]).includes(termo) ? (termo as GenericoCarneId) : null
}

export function lerPedidoGenerico(mensagem: string): PedidoGenerico | null {
  const texto = normalizarTexto(mensagem)
  if (!texto || NAO_E_PEDIDO.test(texto)) return null
  const { itens, termosNegados } = lerItensDaLista(mensagem)
  if (termosNegados.length > 0) return null
  const alvos = itens.filter((item) => genericoDoItem(item) !== null)
  if (alvos.length !== 1) return null
  const [alvo] = alvos
  if (alvo.marca || alvo.restricoes.length > 0) return null
  // "frango 1kg": o peso no fim é a quantidade pedida, não tamanho de pacote.
  let { quantidadeCompra, unidadeCompra } = alvo
  if (alvo.tamanhoEmbalagem) {
    const { valor, unidade } = alvo.tamanhoEmbalagem
    if (unidade !== 'kg' && unidade !== 'g') return null
    quantidadeCompra = Math.min(999, quantidadeCompra * (unidade === 'g' ? valor / 1000 : valor))
    unidadeCompra = 'kg'
  }
  return {
    generico: genericoDoItem(alvo) as GenericoCarneId,
    quantidadeCompra,
    unidadeCompra,
    outrosItens: itens.filter((item) => item !== alvo),
  }
}

/** Plano da pergunta: os outros itens entram e o genérico vira pergunta, nessa ordem. */
export function planoDoGenerico(pedido: PedidoGenerico): PlanoDeAcoes {
  const pergunta: AcaoPlano = {
    tipo: 'perguntar_generico',
    generico: pedido.generico,
    quantidadeCompra: pedido.quantidadeCompra,
    unidadeCompra: pedido.unidadeCompra,
  }
  return pedido.outrosItens.length > 0
    ? [{ tipo: 'adicionar', itens: pedido.outrosItens }, pergunta]
    : [pergunta]
}

const RECUSA = /^(?:nao|nao quero|nao precisa|nao obrigad[oa]|deixa|deixa pra la|esquece|melhor nao)$/
/** Cortesia e apoio que podem vir antes da opção: "quero peito", "pode ser coxa". */
const APOIO_NO_INICIO = /^(?:pode ser|quero|prefiro|vai de|me ve|o|a|um|uma)\s+/

function opcaoDaResposta(generico: GenericoCarneId, mensagem: string): OpcaoDoGenerico | null {
  let texto = normalizarTexto(mensagem)
  while (APOIO_NO_INICIO.test(texto)) texto = texto.replace(APOIO_NO_INICIO, '')
  const opcoes = [...PERGUNTAS_DOS_GENERICOS[generico].opcoes].sort(
    (a, b) => Math.max(...b.chaves.map((c) => c.length)) - Math.max(...a.chaves.map((c) => c.length)),
  )
  return opcoes.find((opcao) => opcao.chaves.includes(texto)) ?? null
}

/** Resposta à pergunta do genérico em aberto. Outra coisa volta null e a pendência fica. */
export function lerRespostaGenerico(mensagem: string, estado: EstadoMavi): PlanoDeAcoes | null {
  const { genericoPendente } = contextoDoEstado(estado)
  if (!genericoPendente) return null
  if (RECUSA.test(normalizarTexto(mensagem))) return [{ tipo: 'papo', subtipo: 'recusa_proposta' }]
  const opcao = opcaoDaResposta(genericoPendente.generico, mensagem)
  if (!opcao) return null
  const item = parsearItem(opcao.termo)
  if (!item) return null
  return [
    {
      tipo: 'adicionar',
      itens: [
        {
          ...item,
          quantidadeCompra: genericoPendente.quantidadeCompra,
          unidadeCompra: genericoPendente.unidadeCompra,
        },
      ],
    },
  ]
}
