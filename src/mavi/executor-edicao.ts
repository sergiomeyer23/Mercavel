import { substituirLinha } from './alvo-da-lista'
import { semAtributos } from './atributos'
import type { BaseMavi } from './base'
import type { ReferenciaResolvida } from './contexto'
import type { EstadoMavi, ItemParser, LinhaMavi } from './contratos'
import { comNovaQuantidade, trocarItemDaLinha, trocarPorPreferencia } from './edicao-de-linha'
import type { ResultadoDaAcao } from './executor'
import { aplicarOperacao } from './ferramentas'
import { parsearItem } from './item-parser'
import { parsearMensagemRegras } from './parser-regras'
import type { AcaoPlano, ReferenciaItem } from './plano-acoes'
import { nomeDaLinha, textoDaTroca, textoDosNaoEncontrados } from './textos-conversa'

// Ações do plano que mexem numa linha existente. A referência já chega resolvida:
// uma linha, mais de uma possível (pergunta) ou nenhuma (diz que não achou).

export type AcaoDeEdicao = Extract<AcaoPlano, { referencia: ReferenciaItem }>
type Acao<T extends AcaoDeEdicao['tipo']> = Extract<AcaoDeEdicao, { tipo: T }>

interface ContextoDaEdicao {
  base: BaseMavi
  estado: EstadoMavi
  mensagem: string
  alvo: ReferenciaResolvida
}
type ComLinha = Omit<ContextoDaEdicao, 'alvo'> & { linha: LinhaMavi }

const QUANTIDADE_MAXIMA = 999
const PERGUNTA_DA_ACAO: Record<AcaoDeEdicao['tipo'], { pergunta: string; aviso: string }> = {
  remover: { pergunta: 'Qual você quer tirar?', aviso: 'remocao_ambigua' },
  trocar: { pergunta: 'Qual você quer trocar?', aviso: 'troca_ambigua' },
  mudar_quantidade: { pergunta: 'Qual você quer ajustar?', aviso: 'quantidade_ambigua' },
}

/** "Café" no meio da frase vira "café". */
function nomeNaFrase(linha: LinhaMavi): string {
  const nome = nomeDaLinha(linha)
  return nome.charAt(0).toLowerCase() + nome.slice(1)
}

const nomeDaReferencia = (referencia: ReferenciaItem): string =>
  referencia.tipo === 'termo' ? referencia.termo : 'esse item'

function remover({ base, estado, linha }: ComLinha): ResultadoDaAcao {
  const semItem = aplicarOperacao(base, estado, { tipo: 'remover', linhaId: linha.pedido.linhaId })
  const vazia = semItem.linhas.length === 0 ? ' Sua lista ficou vazia.' : ''
  return { estado: semItem, texto: `Tirei ${nomeNaFrase(linha)}.${vazia}` }
}

function mudarQuantidade(contexto: ComLinha, acao: Acao<'mudar_quantidade'>): ResultadoDaAcao {
  const { base, estado, linha } = contexto
  const pedida = acao.quantidade ?? linha.pedido.quantidadeCompra + (acao.delta ?? 0)
  if (pedida <= 0) return remover(contexto)
  const nova = comNovaQuantidade(base, linha, Math.min(pedida, QUANTIDADE_MAXIMA))
  const { quantidadeCompra, unidadeCompra } = nova.pedido
  const quantidade = quantidadeCompra.toLocaleString('pt-BR')
  const unidade = unidadeCompra === 'un' ? '' : ` ${unidadeCompra}`
  return {
    estado: substituirLinha(estado, nova),
    texto: `Ajustei ${nomeNaFrase(linha)} para ${quantidade}${unidade}.`,
  }
}

/** Lê o destino como o parser leria na frase inteira: "desnatado" vira "leite desnatado".
 * A base é o termo sem os atributos atuais: com "leite integral", a frase sintética
 * fundiria os dois atributos ("leite integral desnatado") e não acharia produto. */
function itemDeDestino({ pedido }: LinhaMavi, destino: string): ItemParser | null {
  const lida = parsearMensagemRegras(`troca ${semAtributos(pedido.termo)} por ${destino}`)
  return lida.acao === 'trocar' && lida.itens[0] ? lida.itens[0] : parsearItem(destino)
}

function trocar(contexto: ComLinha, { destino, preferencia }: Acao<'trocar'>): ResultadoDaAcao {
  const { base, estado, linha, mensagem } = contexto
  if (preferencia) {
    const nova = trocarPorPreferencia(base, linha, preferencia)
    if (!nova) {
      const criterio = preferencia === 'mais_barato' ? 'opção mais barata' : 'outra marca com preço'
      return { estado, texto: `Não achei ${criterio} para ${nomeNaFrase(linha)}. Deixei como estava.` }
    }
    const trocado = substituirLinha(estado, nova)
    return { estado: trocado, texto: textoDaTroca(base, trocado, linha, nova) }
  }
  const item = itemDeDestino(linha, destino)
  if (!item) return { estado, texto: `Não entendi pelo que trocar ${nomeNaFrase(linha)}. Me diz o produto?` }
  const troca = trocarItemDaLinha(base, linha, item, mensagem)
  if ('rejeitado' in troca) {
    return {
      estado,
      texto: `${textoDosNaoEncontrados([troca.rejeitado])} Mantive ${nomeNaFrase(linha)} como estava.`,
      barrados: [troca.rejeitado],
    }
  }
  const trocado = substituirLinha(estado, troca.nova)
  return { estado: trocado, texto: textoDaTroca(base, trocado, linha, troca.nova) }
}

export function executarEdicao(contexto: ContextoDaEdicao, acao: AcaoDeEdicao): ResultadoDaAcao {
  const { alvo, ...resto } = contexto
  const { estado } = resto
  const { pergunta, aviso } = PERGUNTA_DA_ACAO[acao.tipo]
  if (!alvo) {
    const texto =
      estado.linhas.length === 0
        ? 'Sua lista está vazia, não tem item para mexer. Me diz os produtos que eu começo.'
        : `Não achei ${nomeDaReferencia(acao.referencia)} na sua lista.`
    return { estado, texto, avisos: [aviso] }
  }
  if ('ambigua' in alvo) {
    return {
      estado,
      texto: `Achei mais de um item parecido com ${nomeDaReferencia(acao.referencia)}. ${pergunta}`,
      avisos: [aviso],
      expressao: 'qual-voce-quer',
    }
  }
  const comLinha: ComLinha = { ...resto, linha: alvo }
  if (acao.tipo === 'remover') return remover(comLinha)
  return acao.tipo === 'trocar' ? trocar(comLinha, acao) : mudarQuantidade(comLinha, acao)
}
