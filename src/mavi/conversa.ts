import { linhasDoAlvo, linhasDoAlvoOuUltima, substituirLinha } from './alvo-da-lista'
import type { BaseMavi } from './base'
import { classificarIntencao } from './classificador-intencao'
import { textoDosCombustiveis } from './combustivel'
import { combustiveisDaMensagem } from './combustivel-na-mensagem'
import {
  atualizarContextoAposMutacao,
  comNaoEntendidos,
  naoEntendidosSeguidos,
  rotuloDaMutacao,
  semPendencias,
} from './contexto'
import type { EstadoMavi, PedidoConversa, RespostaConversa, SaidaParser } from './contratos'
import { comNovaQuantidade, trocarItemDaLinha } from './edicao-de-linha'
import { executarPlano } from './executor'
import { aplicarOperacao, faqDoSite, linhaCard, maioresDiferencas, produtoComparado } from './ferramentas'
import { interpretarComLLM, planejar } from './interpretador'
import { parsearMensagemRegras } from './parser-regras'
import type { PlanoDeAcoes } from './plano-acoes'
import { adicionarItens, adicionarPeloNome, pedidoDoItem, retirarInexistentes } from './portao-existencia'
import { rotuloCanonico } from './produtos-canonicos'
import { criarProvedorDoAmbiente, type ProvedorLLM } from './provedor-llm'
import {
  criarRastro,
  interpretacaoDasRegras,
  interpretacaoDoNomeExato,
  interpretacaoDoPapo,
  interpretacaoDoPlano,
  type MedicaoConversa,
  type RastroConversa,
} from './rastro-conversa'
import { responderRemocao } from './remocao'
import { resolverPedido, revalidarEstado } from './resolucao-canonica'
import { montarResposta, type ContextoConversa } from './resposta-conversa'
import {
  brl,
  dataCurta,
  textoAposAdicionar,
  textoConversa,
  textoDaLista,
  textoDaTroca,
  textoDoTotal,
  textoDosNaoEncontrados,
  textoDosRetirados,
  textoDosTipos,
} from './textos-conversa'
import { textoDeFallback } from './textos-fallback'
import { textoDaPerguntaSemPreco, textoDosSemPreco } from './textos-sem-preco'

// Orquestrador. O plano (interpretador + executor) cuida de várias ações, referência
// e contexto; o resto segue o fluxo determinístico de uma ação da Fase 1. O modelo só
// entra em processarConversaAsync, quando há provedor e as regras não entenderam.

const LISTA_AJUSTADA = 'Pronto, ajustei sua lista.'
const AVISO_NAO_ENTENDI = 'nao_entendi'
const AVISO_FRUSTRACAO = 'frustracao'

export interface OpcoesConversa {
  ativa?: boolean
  agora?: Date
  /** Preenchido durante o processamento, para o registro da conversa. */
  rastro?: RastroConversa
}

// "arroz, não quero café": o café sai da lista se estava nela, e a resposta diz
// o que ficou de fora. Alvo que casa com mais de uma linha não é removido no chute.
function retirarNegados(
  base: BaseMavi,
  estado: EstadoMavi,
  termos: string[],
): { estado: EstadoMavi; aviso: string } {
  const duvidosos: string[] = []
  let atual = estado
  for (const termo of termos) {
    const alvos = linhasDoAlvo(atual, termo)
    if (alvos.length > 1) duvidosos.push(termo)
    if (alvos.length === 1) {
      atual = aplicarOperacao(base, atual, { tipo: 'remover', linhaId: alvos[0].pedido.linhaId })
    }
  }
  const fora = termos.filter((termo) => !duvidosos.includes(termo))
  const avisos = [
    fora.length > 0 ? ` Deixei de fora: ${fora.join(', ')}.` : '',
    duvidosos.length > 0
      ? ` Achei mais de um item parecido com ${duvidosos.join(', ')}: toque no item certo para tirar.`
      : '',
  ]
  return { estado: atual, aviso: avisos.join('') }
}

function responderPapo(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  subtipo: string | null,
): RespostaConversa {
  if (subtipo === 'limpar_lista') {
    return montarResposta(
      contexto,
      semPendencias({ ...estado, linhas: [] }),
      'Pronto, limpei sua lista de compras. Me manda os produtos quando quiser começar outra.',
      { expressao: 'lista-vazia' },
    )
  }
  const { texto, expressao } = textoConversa(subtipo, estado)
  const desabafou = subtipo === 'insulto' || subtipo === 'frustracao'
  return montarResposta(contexto, estado, texto, { expressao, avisos: desabafou ? [AVISO_FRUSTRACAO] : [] })
}

function responderSemEntender(contexto: ContextoConversa, estado: EstadoMavi): RespostaConversa {
  const texto = textoDeFallback('nao_entendi', naoEntendidosSeguidos(estado))
  return montarResposta(contexto, estado, texto, { avisos: [AVISO_NAO_ENTENDI] })
}

function responderMaioresDiferencas(contexto: ContextoConversa, estado: EstadoMavi): RespostaConversa {
  const itens = maioresDiferencas(contexto.base, 10, contexto.agora)
  const primeira = itens[0]
  const texto = primeira
    ? `A maior diferença agora é ${brl(primeira.diferencaCentavos)} em ${primeira.nome}: ${brl(primeira.menor.precoCentavos)} no ${primeira.menor.mercadoNome} e ${brl(primeira.maior.precoCentavos)} no ${primeira.maior.mercadoNome}, com coleta de ${dataCurta(primeira.menor.coletadoEm)}.`
    : 'Não encontrei diferenças comparáveis na base atual.'
  return montarResposta(contexto, estado, texto, { cards: [{ tipo: 'maiores_diferencas', itens }] })
}

function responderProduto(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
  mensagem: string,
): RespostaConversa {
  const { base, pedido, agora } = contexto
  const item = parser.itens[0]
  if (!item) return responderSemEntender(contexto, estado)
  const linha = resolverPedido(base, pedidoDoItem(item, `${pedido.idMensagem}-busca`, mensagem))
  if (linha.estado.tipo === 'sem_preco') {
    return montarResposta(contexto, estado, textoDaPerguntaSemPreco(rotuloCanonico(linha.estado)))
  }
  if (linha.estado.tipo === 'por_kg') {
    // Pergunta de preço de corte não entra na lista: responde o quilo com
    // mercado, fonte e data, como manda a regra de preço.
    const menor = linhaCard(base, linha, agora).ofertasPorKg[0]
    const texto = menor
      ? `O quilo de ${linha.estado.rotulo} está a partir de ${brl(menor.precoKgCentavos)} no ${menor.mercadoNome}, fonte ${menor.fonte}, coleta de ${dataCurta(menor.coletadoEm)}.`
      : 'Achei o corte, mas sem oferta por quilo na base atual.'
    return montarResposta(contexto, estado, texto)
  }
  if (linha.estado.tipo === 'resolvido') {
    const comparado = produtoComparado(base, linha.estado.produtoId, agora)
    const menor = comparado?.ofertas[0]
    const texto = menor
      ? `Achei ${comparado?.produto.nome}. O menor preço é ${brl(menor.precoCentavos)} no ${menor.mercadoNome}, fonte ${menor.fonte}, coleta de ${dataCurta(menor.coletadoEm)}.`
      : 'Achei o produto, mas sem oferta disponível na base atual.'
    return montarResposta(contexto, estado, texto, {
      cards: comparado ? [{ tipo: 'produto', ...comparado }] : [],
    })
  }
  const { estado: comItem, rejeitados } = adicionarItens(base, estado, [item], pedido.idMensagem, mensagem)
  const texto =
    textoDosNaoEncontrados(rejeitados) || 'Achei mais de uma opção que muda o preço. Qual você quer?'
  return montarResposta(contexto, comItem, texto, { itensNaoEncontrados: rejeitados })
}

function responderQuantidade(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
): RespostaConversa {
  const alvos = linhasDoAlvoOuUltima(estado, parser.alvoTermo)
  if (alvos.length !== 1 || !parser.novaQuantidade) {
    return montarResposta(
      contexto,
      estado,
      'Não consegui identificar um único item para mudar a quantidade. Toque no item da lista para ajustar.',
      { avisos: ['quantidade_ambigua'] },
    )
  }
  const nova = comNovaQuantidade(contexto.base, alvos[0], parser.novaQuantidade, parser.novaUnidade)
  const ajustado = substituirLinha(estado, nova)
  return montarResposta(contexto, ajustado, textoDaLista(ajustado, LISTA_AJUSTADA))
}

function responderTroca(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
  mensagem: string,
): RespostaConversa {
  const { base } = contexto
  const [alvo, ...outros] = linhasDoAlvoOuUltima(estado, parser.alvoTermo)
  const item = parser.itens[0]
  if (!alvo || outros.length > 0 || !item) {
    return montarResposta(
      contexto,
      estado,
      'Não consegui identificar um único item para trocar. Toque no item da lista e escolha a alternativa.',
      { avisos: ['troca_ambigua'] },
    )
  }
  const troca = trocarItemDaLinha(base, alvo, item, mensagem)
  if ('rejeitado' in troca) {
    const texto = `${textoDosNaoEncontrados([troca.rejeitado])} Mantive ${alvo.pedido.termo} como estava.`
    return montarResposta(contexto, estado, texto, { itensNaoEncontrados: [troca.rejeitado] })
  }
  const trocado = substituirLinha(estado, troca.nova)
  return montarResposta(contexto, trocado, textoDaTroca(base, trocado, alvo, troca.nova))
}

function responderAdicao(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
  mensagem: string,
): RespostaConversa {
  const { base, pedido } = contexto
  const semNegados = retirarNegados(base, estado, parser.termosNegados ?? [])
  // "arroz e gasolina": o produto entra e o combustível é só respondido.
  const combustiveis = combustiveisDaMensagem(mensagem)
  const itens = parser.itens.filter(
    ({ termo, textoOriginal = termo }) => combustiveisDaMensagem(textoOriginal).length === 0,
  )
  const dosCombustiveis = combustiveis.length > 0 ? ` ${textoDosCombustiveis(base.postos, combustiveis)}` : ''
  const adicao = adicionarItens(base, semNegados.estado, itens, pedido.idMensagem, mensagem)
  const texto = textoAposAdicionar(base, adicao) + semNegados.aviso + dosCombustiveis
  return montarResposta(contexto, adicao.estado, texto, { itensNaoEncontrados: adicao.rejeitados })
}

function responderNaoEntendi(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
  mensagem: string,
): RespostaConversa {
  if (parser.itens.length === 0) return responderSemEntender(contexto, estado)
  const { base, pedido } = contexto
  const adicao = adicionarItens(base, estado, parser.itens, pedido.idMensagem, mensagem)
  const parcial = 'Entendi uma parte e coloquei na lista. Me diz o que faltou que eu completo.'
  const texto =
    adicao.entraram > 0
      ? [
          parcial,
          textoDosSemPreco(adicao.semPreco),
          textoDosTipos(base, adicao.novas),
          textoDosNaoEncontrados(adicao.rejeitados),
        ]
          .filter(Boolean)
          .join(' ')
      : textoAposAdicionar(base, adicao)
  return montarResposta(contexto, adicao.estado, texto, {
    avisos: ['entendimento_parcial'],
    itensNaoEncontrados: adicao.rejeitados,
  })
}

function responderPlano(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  mensagem: string,
  plano: PlanoDeAcoes,
  modo: 'deterministico' | 'llm',
): RespostaConversa {
  const { base, pedido, agora } = contexto
  const feito = executarPlano(base, estado, plano, { agora, idMensagem: pedido.idMensagem, mensagem })
  return montarResposta(contexto, feito.estado, feito.texto, {
    modo,
    cards: feito.cards,
    avisos: feito.avisos,
    expressao: feito.expressao,
    itensNaoEncontrados: feito.barrados,
  })
}

/** Clique e fluxo de uma ação também viram passo de desfazer; o plano já registra o dele. */
function comPassoDeDesfazer(antes: EstadoMavi, resposta: RespostaConversa): RespostaConversa {
  const { estado } = resposta
  return { ...resposta, estado: atualizarContextoAposMutacao(antes, estado, rotuloDaMutacao(antes, estado)) }
}

/** O fallback da próxima mensagem muda enquanto as anteriores seguirem sem entendimento. */
function contarNaoEntendidos(antes: EstadoMavi, resposta: RespostaConversa): RespostaConversa {
  const { avisos } = resposta
  const ficouSemEntender = avisos.includes(AVISO_NAO_ENTENDI) || avisos.includes(AVISO_FRUSTRACAO)
  const seguidos = ficouSemEntender ? naoEntendidosSeguidos(antes) + 1 : 0
  return { ...resposta, estado: comNaoEntendidos(resposta.estado, seguidos) }
}

function responderMensagem(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  mensagem: string,
): RespostaConversa {
  if (!mensagem) return montarResposta(contexto, estado, textoDaLista(estado, 'Sua lista continua aqui.'))

  const { base, rastro } = contexto
  // Cópia: o portão soma quantidade na própria linha, e o "antes" mudaria junto.
  const antes = structuredClone(estado)
  if (rastro) rastro.estadoAnterior = antes

  const plano = planejar(mensagem, estado, base)
  if (plano) {
    if (rastro) rastro.interpretacao = interpretacaoDoPlano(plano, 'regras')
    return contarNaoEntendidos(antes, responderPlano(contexto, estado, mensagem, plano, 'deterministico'))
  }
  return contarNaoEntendidos(antes, comPassoDeDesfazer(antes, responderUmaAcao(contexto, estado, mensagem)))
}

function responderUmaAcao(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  mensagem: string,
): RespostaConversa {
  const { base, pedido, agora, rastro } = contexto
  const { intencao, subtipo } = classificarIntencao(mensagem)
  if (intencao === 'papo') {
    if (rastro) rastro.interpretacao = interpretacaoDoPapo(subtipo)
    return responderPapo(contexto, estado, subtipo)
  }

  const peloNome = adicionarPeloNome(base, estado, mensagem, pedido.idMensagem)
  if (peloNome) {
    if (rastro) rastro.interpretacao = interpretacaoDoNomeExato(mensagem)
    return montarResposta(contexto, peloNome.estado, textoAposAdicionar(base, peloNome))
  }

  const parser = parsearMensagemRegras(mensagem)
  if (rastro) rastro.interpretacao = interpretacaoDasRegras(parser)
  switch (parser.acao) {
    case 'conversa':
      return responderPapo(contexto, estado, parser.alvoTermo)
    case 'faq': {
      const perguntaId = parser.faqId ?? 'como_funciona'
      const faq = faqDoSite(base, perguntaId)
      return montarResposta(contexto, estado, faq.texto, { cards: [{ tipo: 'faq', perguntaId, ...faq }] })
    }
    case 'maiores_diferencas':
      return responderMaioresDiferencas(contexto, estado)
    case 'combustivel':
      return montarResposta(
        contexto,
        estado,
        textoDosCombustiveis(base.postos, combustiveisDaMensagem(mensagem)),
      )
    case 'comparar_total':
      return montarResposta(contexto, estado, textoDoTotal(base, estado, agora))
    case 'buscar_produto':
    case 'comparar_produto':
      return responderProduto(contexto, estado, parser, mensagem)
    case 'remover':
      return responderRemocao(contexto, estado, parser)
    case 'mudar_quantidade':
      return responderQuantidade(contexto, estado, parser)
    case 'trocar':
      return responderTroca(contexto, estado, parser, mensagem)
    case 'montar_lista':
    case 'adicionar':
      return responderAdicao(contexto, estado, parser, mensagem)
    case 'fora_escopo':
      return montarResposta(
        contexto,
        estado,
        'Essa parte eu não sei, mas conversar comigo você pode. Meu forte é montar sua lista de compras e, quando você tocar em Comparar preços, buscar cada item nos mercados de Cascavel. O que você precisa comprar?',
        { avisos: ['fora_escopo'] },
      )
    case 'nao_entendi':
      return responderNaoEntendi(contexto, estado, parser, mensagem)
  }
}

export function processarConversa(
  base: BaseMavi,
  pedido: PedidoConversa,
  opcoes: OpcoesConversa = {},
): RespostaConversa {
  const contexto: ContextoConversa = {
    base,
    pedido,
    agora: opcoes.agora ?? new Date(),
    rastro: opcoes.rastro,
  }
  // Cópia: o estado do pedido é de quem chamou, e a soma em item repetido altera a linha.
  const revalidado = revalidarEstado(base, structuredClone(pedido.estado))

  if (opcoes.ativa === false) {
    return montarResposta(
      contexto,
      revalidado,
      'A Mavi está em modo manual agora. Sua lista continua aqui para você buscar e comparar sem a conversa.',
      { cards: [{ tipo: 'modo_manual', motivo: 'desligado' }], modo: 'manual', avisos: ['mavi_desligada'] },
    )
  }
  if (pedido.acao === 'recalcular') {
    return montarResposta(contexto, revalidado, textoDoTotal(base, revalidado, contexto.agora))
  }
  const operacao =
    pedido.acao === 'escolher_opcao' && pedido.escolha
      ? { tipo: 'trocar' as const, ...pedido.escolha }
      : pedido.acao === 'editar_lista'
        ? pedido.operacao
        : undefined
  if (operacao) {
    const estado = aplicarOperacao(base, revalidado, operacao)
    const resposta = montarResposta(contexto, estado, textoDaLista(estado, LISTA_AJUSTADA))
    return comPassoDeDesfazer(revalidado, resposta)
  }

  const mensagem = pedido.mensagem?.trim() ?? ''
  if (pedido.acao !== 'mensagem') return responderMensagem(contexto, revalidado, mensagem)
  const { estado, retirados } = retirarInexistentes(revalidado)
  const resposta = responderMensagem(contexto, estado, mensagem)
  return { ...resposta, texto: resposta.texto + textoDosRetirados(retirados) }
}

export interface OpcoesConversaAsync extends OpcoesConversa {
  /** Sem informar, vale o do ambiente; null força só regras. */
  provedor?: ProvedorLLM | null
}

const CONFIANCA_SEM_MODELO = 0.6

/** Só frase que as regras leram mal paga modelo. */
function precisaDoModelo({ interpretacao }: RastroConversa): boolean {
  const parser = interpretacao?.parser
  return Boolean(parser && (parser.acao === 'nao_entendi' || parser.confianca < CONFIANCA_SEM_MODELO))
}

/** Responde pelas regras primeiro. O modelo só substitui essa resposta com plano válido e executado. */
export async function processarConversaAsync(
  base: BaseMavi,
  pedido: PedidoConversa,
  opcoes: OpcoesConversaAsync = {},
): Promise<RespostaConversa> {
  const inicio = performance.now()
  const agora = opcoes.agora ?? new Date()
  const rastro = opcoes.rastro ?? criarRastro()
  const medir = (
    origemPlano: MedicaoConversa['origemPlano'],
    tokensEntrada: number | null = null,
    tokensSaida: number | null = null,
  ): void => {
    const latenciaMs = Math.round(performance.now() - inicio)
    rastro.medicao = { latenciaMs, origemPlano, tokensEntrada, tokensSaida }
  }

  const dasRegras = processarConversa(base, pedido, { ...opcoes, agora, rastro })
  const provedor = opcoes.provedor === undefined ? criarProvedorDoAmbiente() : opcoes.provedor
  if (!provedor || !precisaDoModelo(rastro)) {
    medir('regras')
    return dasRegras
  }

  const mensagem = pedido.mensagem?.trim() ?? ''
  const { estado, retirados } = retirarInexistentes(revalidarEstado(base, structuredClone(pedido.estado)))
  const lida = await interpretarComLLM(mensagem, estado, provedor)
  if (!lida) {
    medir('fallback')
    return dasRegras
  }
  try {
    const rastroDoPlano = criarRastro()
    const contexto: ContextoConversa = { base, pedido, agora, rastro: rastroDoPlano }
    const resposta = contarNaoEntendidos(estado, responderPlano(contexto, estado, mensagem, lida.plano, 'llm'))
    rastro.interpretacao = interpretacaoDoPlano(lida.plano, 'llm')
    rastro.barrados = rastroDoPlano.barrados
    medir('llm', lida.tokensEntrada, lida.tokensSaida)
    return { ...resposta, texto: resposta.texto + textoDosRetirados(retirados) }
  } catch (erro) {
    console.error(`[mavi] plano não executado: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`)
    medir('fallback', lida.tokensEntrada, lida.tokensSaida)
    return dasRegras
  }
}
