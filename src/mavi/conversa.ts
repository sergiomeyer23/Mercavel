import { normalizarTexto, type BaseMavi } from './base'
import { classificarIntencao } from './classificador-intencao'
import type { EstadoMavi, LinhaMavi, PedidoConversa, RespostaConversa, SaidaParser } from './contratos'
import { aplicarOperacao, faqDoSite, linhaCard, maioresDiferencas, produtoComparado } from './ferramentas'
import { parsearMensagemRegras } from './parser-regras'
import {
  adicionarItens,
  adicionarPeloNome,
  pedidoDoItem,
  rejeicaoDaLinha,
  retirarInexistentes,
} from './portao-existencia'
import { acharCanonico, contemPalavras, rotuloCanonico } from './produtos-canonicos'
import {
  interpretacaoDasRegras,
  interpretacaoDoNomeExato,
  interpretacaoDoPapo,
  type RastroConversa,
} from './rastro-conversa'
import { resolverPedido, revalidarEstado } from './resolucao-canonica'
import { montarResposta, type ContextoConversa } from './resposta-conversa'
import {
  brl,
  dataCurta,
  textoAposAdicionar,
  textoConversa,
  textoDaLista,
  textoDoTotal,
  textoDosNaoEncontrados,
  textoDosRetirados,
  textoDosTipos,
} from './textos-conversa'
import { textoDaPerguntaSemPreco, textoDosSemPreco } from './textos-sem-preco'

// Orquestrador determinístico da Fase 1: lê a intenção, chama a ferramenta e
// devolve a resposta. Os textos ficam em textos-conversa.ts.

const LISTA_AJUSTADA = 'Pronto, ajustei sua lista.'

export interface OpcoesConversa {
  ativa?: boolean
  agora?: Date
  /** Preenchido durante o processamento, para o registro da conversa. */
  rastro?: RastroConversa
}

/** "tira a mandioca" acha o item que entrou como "aipim". */
function linhasDoCanonico(linhas: LinhaMavi[], alvoTermo: string): LinhaMavi[] {
  const canonico = acharCanonico(alvoTermo)
  if (!canonico) return []
  const { produto, variante } = canonico
  return linhas.filter(
    ({ estado }) =>
      estado.tipo === 'sem_preco' &&
      estado.nome === produto.nome &&
      (!variante || estado.variante === variante),
  )
}

function linhasDoAlvo(estado: EstadoMavi, alvoTermo: string | null): LinhaMavi[] {
  if (!alvoTermo) return []
  const doCanonico = linhasDoCanonico(estado.linhas, alvoTermo)
  if (doCanonico.length > 0) return doCanonico
  const alvo = normalizarTexto(alvoTermo)
  return estado.linhas.filter((linha) => {
    const termo = normalizarTexto(linha.pedido.termo)
    // Por palavra inteira: "maca" está dentro de "macarrao".
    if (linha.estado.tipo === 'sem_preco') return contemPalavras(termo, alvo) || contemPalavras(alvo, termo)
    const produtoId = linha.estado.tipo === 'resolvido' ? normalizarTexto(linha.estado.produtoId) : ''
    return (
      termo === alvo || termo.includes(alvo) || alvo.includes(termo) || produtoId.split(' ').includes(alvo)
    )
  })
}

/** Sem alvo nomeado ("muda pra 3 kg", "troca por pernil"), vale a última linha, que é a do contexto. */
function linhasDoAlvoOuUltima(estado: EstadoMavi, alvoTermo: string | null): LinhaMavi[] {
  return alvoTermo ? linhasDoAlvo(estado, alvoTermo) : estado.linhas.slice(-1)
}

function substituirLinha(estado: EstadoMavi, nova: LinhaMavi): EstadoMavi {
  const linhas = estado.linhas.map((linha) => (linha.pedido.linhaId === nova.pedido.linhaId ? nova : linha))
  return { ...estado, linhas }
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
      { ...estado, linhas: [] },
      'Pronto, limpei sua lista de compras. Me manda os produtos quando quiser começar outra.',
      { expressao: 'lista-vazia' },
    )
  }
  const { texto, expressao } = textoConversa(subtipo, estado)
  return montarResposta(contexto, estado, texto, { expressao })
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
  if (!item) {
    return montarResposta(
      contexto,
      estado,
      'Hmm, não entendi essa parte, mas estou aqui. Você quer montar uma lista ou comparar os preços da que já tem?',
      { avisos: ['nao_entendi'] },
    )
  }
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

function responderRemocao(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
): RespostaConversa {
  const { base } = contexto
  if (parser.termosNegados && parser.termosNegados.length > 1) {
    const semNegados = retirarNegados(base, estado, parser.termosNegados)
    const texto = textoDaLista(semNegados.estado, LISTA_AJUSTADA) + semNegados.aviso
    return montarResposta(contexto, semNegados.estado, texto)
  }
  const alvos = linhasDoAlvo(estado, parser.alvoTermo)
  if (alvos.length !== 1) {
    return montarResposta(
      contexto,
      estado,
      alvos.length === 0
        ? 'Não achei esse item na sua lista. Confira a lista e toque no item para remover.'
        : 'Achei mais de um item parecido. Qual você quer tirar? Toque no item certo da lista.',
      { avisos: ['remocao_ambigua'] },
    )
  }
  const semItem = aplicarOperacao(base, estado, { tipo: 'remover', linhaId: alvos[0].pedido.linhaId })
  return montarResposta(contexto, semItem, textoDaLista(semItem, LISTA_AJUSTADA))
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
  const alvo = alvos[0]
  const pedido = {
    ...alvo.pedido,
    quantidadeCompra: parser.novaQuantidade,
    ...(parser.novaUnidade ? { unidadeCompra: parser.novaUnidade } : {}),
  }
  const resolvida = resolverPedido(contexto.base, pedido)
  // Mudar a quantidade não pode derrubar produto que já estava certo na lista.
  const perdeuProduto = resolvida.estado.tipo === 'sem_preco' && alvo.estado.tipo === 'resolvido'
  const nova = rejeicaoDaLinha(resolvida) || perdeuProduto ? { ...alvo, pedido } : resolvida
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
  const alvos = linhasDoAlvoOuUltima(estado, parser.alvoTermo)
  const item = parser.itens[0]
  if (alvos.length !== 1 || !item) {
    return montarResposta(
      contexto,
      estado,
      'Não consegui identificar um único item para trocar. Toque no item da lista e escolha a alternativa.',
      { avisos: ['troca_ambigua'] },
    )
  }
  const { linhaId, quantidadeCompra } = alvos[0].pedido
  const nova = resolverPedido(base, { ...pedidoDoItem(item, linhaId, mensagem), quantidadeCompra })
  const rejeitado = rejeicaoDaLinha(nova)
  if (rejeitado) {
    const texto = `${textoDosNaoEncontrados([rejeitado])} Mantive ${alvos[0].pedido.termo} como estava.`
    return montarResposta(contexto, estado, texto, { itensNaoEncontrados: [rejeitado] })
  }
  const trocado = substituirLinha(estado, nova)
  const semPreco = nova.estado.tipo === 'sem_preco' ? [rotuloCanonico(nova.estado)] : []
  const partes = [
    textoDaLista(trocado, LISTA_AJUSTADA),
    textoDosSemPreco(semPreco),
    textoDosTipos(base, [nova]),
  ]
  const texto = partes.filter(Boolean).join(' ')
  return montarResposta(contexto, trocado, texto)
}

function responderAdicao(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
  mensagem: string,
): RespostaConversa {
  const { base, pedido } = contexto
  const semNegados = retirarNegados(base, estado, parser.termosNegados ?? [])
  const adicao = adicionarItens(base, semNegados.estado, parser.itens, pedido.idMensagem, mensagem)
  return montarResposta(contexto, adicao.estado, textoAposAdicionar(base, adicao) + semNegados.aviso, {
    itensNaoEncontrados: adicao.rejeitados,
  })
}

function responderNaoEntendi(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  parser: SaidaParser,
  mensagem: string,
): RespostaConversa {
  if (parser.itens.length === 0) {
    return montarResposta(
      contexto,
      estado,
      'Hmm, não entendi essa parte, mas estou aqui. Você quer montar uma lista, acrescentar um produto ou comparar os preços da lista que já tem?',
      { avisos: ['nao_entendi'] },
    )
  }
  const { base, pedido } = contexto
  const adicao = adicionarItens(base, estado, parser.itens, pedido.idMensagem, mensagem)
  const parcial =
    'Entendi uma parte e já coloquei na sua lista. Confira os itens e me diz o que faltou que eu completo.'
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

function responderMensagem(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  mensagem: string,
): RespostaConversa {
  if (!mensagem) return montarResposta(contexto, estado, textoDaLista(estado, 'Sua lista continua aqui.'))

  const { base, pedido, agora, rastro } = contexto
  // Cópia: o portão soma quantidade na própria linha, e o "antes" mudaria junto.
  if (rastro) rastro.estadoAnterior = structuredClone(estado)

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
  const revalidado = revalidarEstado(base, pedido.estado)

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
  if (pedido.acao === 'escolher_opcao' && pedido.escolha) {
    const estado = aplicarOperacao(base, revalidado, { tipo: 'trocar', ...pedido.escolha })
    return montarResposta(contexto, estado, textoDaLista(estado, LISTA_AJUSTADA))
  }
  if (pedido.acao === 'editar_lista' && pedido.operacao) {
    const estado = aplicarOperacao(base, revalidado, pedido.operacao)
    return montarResposta(contexto, estado, textoDaLista(estado, LISTA_AJUSTADA))
  }

  const mensagem = pedido.mensagem?.trim() ?? ''
  if (pedido.acao !== 'mensagem') return responderMensagem(contexto, revalidado, mensagem)
  const { estado, retirados } = retirarInexistentes(revalidado)
  const resposta = responderMensagem(contexto, estado, mensagem)
  return { ...resposta, texto: resposta.texto + textoDosRetirados(retirados) }
}
