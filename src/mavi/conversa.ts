import { normalizarTexto, type BaseMavi } from './base'
import type {
  CardMavi,
  EstadoMavi,
  ExpressaoMavi,
  ItemParser,
  ItemPedido,
  LinhaMavi,
  PedidoConversa,
  RespostaConversa,
} from './contratos'
import {
  aplicarOperacao,
  compararTotal,
  faqDoSite,
  linhaCard,
  maioresDiferencas,
  produtoComparado,
  resolverItem,
  revalidarEstado,
} from './ferramentas'
import { parsearMensagemRegras } from './parser-regras'

// Orquestrador determinístico da Fase 1. Texto final é template com números
// vindos dos cards; nenhum modelo escreve preço, mercado, data ou total.

export interface OpcoesConversa {
  ativa?: boolean
  agora?: Date
}

const brl = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const dataCurta = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('/') : 'data não informada'

function pedidoDoItem(item: ItemParser, linhaId: string, textoOriginal: string): ItemPedido {
  return {
    linhaId,
    textoOriginal: (item.textoOriginal ?? textoOriginal).slice(0, 200),
    termo: item.termo,
    quantidadeCompra: item.quantidadeCompra,
    unidadeCompra: item.unidadeCompra,
    marca: item.marca,
    tamanhoEmbalagem: item.tamanhoEmbalagem,
    restricoes: item.restricoes,
    origem: 'regra',
  }
}

function adicionarItens(
  base: BaseMavi,
  estado: EstadoMavi,
  itens: ItemParser[],
  idMensagem: string,
  textoOriginal: string,
): EstadoMavi {
  const linhas = [...estado.linhas]
  itens.forEach((item, indice) => {
    const linhaId = `${idMensagem}-${indice + 1}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)
    const nova = resolverItem(base, pedidoDoItem(item, linhaId, textoOriginal))
    if (nova.estado.tipo === 'resolvido') {
      const existente = linhas.find(
        (linha) =>
          linha.estado.tipo === 'resolvido' &&
          linha.estado.produtoId === (nova.estado as { produtoId: string }).produtoId &&
          linha.pedido.unidadeCompra === nova.pedido.unidadeCompra,
      )
      if (existente) {
        existente.pedido = {
          ...existente.pedido,
          quantidadeCompra: Math.min(999, existente.pedido.quantidadeCompra + nova.pedido.quantidadeCompra),
        }
        return
      }
    }
    if (linhas.length < 60) linhas.push(nova)
  })
  return { ...estado, linhas }
}

function linhasDoAlvo(estado: EstadoMavi, alvoTermo: string | null): LinhaMavi[] {
  if (!alvoTermo) return []
  const alvo = normalizarTexto(alvoTermo)
  return estado.linhas.filter((linha) => {
    const termo = normalizarTexto(linha.pedido.termo)
    const produtoId = linha.estado.tipo === 'resolvido' ? normalizarTexto(linha.estado.produtoId) : ''
    return (
      termo === alvo || termo.includes(alvo) || alvo.includes(termo) || produtoId.split(' ').includes(alvo)
    )
  })
}

function finalizar(
  base: BaseMavi,
  pedido: PedidoConversa,
  estado: EstadoMavi,
  texto: string,
  cardsExtras: CardMavi[],
  modo: RespostaConversa['modo'],
  agora: Date,
  avisosExtras: string[] = [],
  expressaoPreferida?: ExpressaoMavi,
): RespostaConversa {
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

  const avisos = new Set(avisosExtras)
  if (linhas.some((l) => l.padraoEscolhido)) avisos.add('padrao_barato_visivel')
  if (linhas.some((l) => l.estado === 'ambiguo' || l.estado === 'nao_encontrado')) avisos.add('item_pendente')
  if (linhas.some((l) => l.menorOferta?.coletaAntiga)) avisos.add('coleta_antiga')
  if (linhas.some((l) => l.estado === 'por_kg')) avisos.add('item_por_kg_fora_do_total')

  let expressao: ExpressaoMavi = expressaoPreferida ?? 'lista-montada'
  if (modo === 'manual') expressao = 'modo-manual'
  else if (linhas.length === 0 && !expressaoPreferida) expressao = 'lista-vazia'
  else if (linhas.some((l) => l.estado === 'ambiguo')) expressao = 'qual-voce-quer'
  else if (totais.divisao) expressao = 'achou-economia'

  return {
    versao: 1,
    idMensagem: pedido.idMensagem,
    estado: estadoFinal,
    texto,
    cards,
    modo,
    expressao,
    versaoBase: base.versao,
    avisos: [...avisos],
  }
}

function textoDoTotal(base: BaseMavi, estado: EstadoMavi, agora: Date): string {
  const totais = compararTotal(base, estado, agora)
  const melhor = totais.completos[0]
  if (melhor) {
    const divisao = totais.divisao
      ? ` Dividindo em dois mercados, sai por ${brl(totais.divisao.totalCentavos)} e economiza ${brl(totais.divisao.economiaCentavos)}.`
      : ''
    return `Montei sua lista. O menor total completo é ${brl(melhor.totalCentavos)} no ${melhor.mercadoNome}, com coleta mais antiga de ${dataCurta(melhor.dataMaisAntiga)}.${divisao} Confira os itens e toque para trocar o que quiser.`
  }
  if (totais.incompletos.length > 0) {
    const pendentes = estado.linhas.filter(
      (l) => l.estado.tipo === 'ambiguo' || l.estado.tipo === 'nao_encontrado',
    ).length
    if (pendentes > 0) {
      return `Montei o que consegui, mas ${pendentes} ${pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha. Por isso o total ainda é parcial: confira a lista e toque no item pendente.`
    }
    return 'Montei o que consegui, mas nenhum mercado tem a lista completa na base atual. Separei os totais parciais e mostrei o que falta em cada um.'
  }
  if (estado.linhas.length > 0) {
    return 'Guardei os itens na lista, mas ainda não há total para comparar. Confira as opções e complete o que faltar.'
  }
  return 'Sua lista está vazia. Me diga os produtos, por exemplo: arroz 5kg, feijão carioca, 2 leites e café 500g.'
}

function textoConversa(tipo: string | null, estado: EstadoMavi): { texto: string; expressao: ExpressaoMavi } {
  const itens = estado.linhas.length
  const lista =
    itens > 0
      ? `Sua lista com ${itens} ${itens === 1 ? 'item' : 'itens'} continua aqui. Quer acrescentar alguma coisa ou comparar o total?`
      : 'Me manda os produtos do jeito que você fala, tipo “arroz 5kg, 2 leites e café 500g”, que eu monto e comparo nos mercados de Cascavel.'
  switch (tipo) {
    case 'saudacao':
      return { texto: `Oi! Que bom te ver por aqui. ${lista}`, expressao: 'lista-montada' }
    case 'como_esta':
      return { texto: `Estou bem, pronta para economizar com você. ${lista}`, expressao: 'lista-montada' }
    case 'obrigado':
      return {
        texto:
          itens > 0
            ? 'Imagina! Sua lista continua guardada aqui. Se quiser, eu comparo o total ou acrescento mais itens.'
            : 'Imagina! Quando quiser, me manda sua lista que eu comparo os preços para você.',
        expressao: 'lista-montada',
      }
    case 'tchau':
      return {
        texto:
          itens > 0
            ? 'Tchau! Sua lista fica guardada aqui para quando você voltar. Boa compra!'
            : 'Tchau! Quando for ao mercado, passa aqui que eu comparo sua lista antes.',
        expressao: 'lista-montada',
      }
    case 'quem_e_voce':
      return {
        texto:
          'Eu sou a Mavi, a assistente de compras do Mercavel. Você me diz o que precisa comprar, eu monto a lista e mostro em qual mercado de Cascavel ela sai mais barata, com fonte e data de cada preço.',
        expressao: 'qual-voce-quer',
      }
    case 'ajuda':
      return {
        texto:
          'Você pode me mandar uma lista (“arroz 5kg, feijão, 2 leites”), pedir um produto (“fralda M”), perguntar as maiores diferenças de hoje ou pedir para comparar o total. Também dá para corrigir falando “tira o café” ou tocando na lista.',
        expressao: 'qual-voce-quer',
      }
    case 'elogio':
      return { texto: `Obrigada! Fico feliz. ${lista}`, expressao: 'achou-economia' }
    case 'confirmacao':
      return {
        texto:
          itens > 0
            ? 'Beleza. Quer que eu compare o total da lista ou vai acrescentar mais alguma coisa?'
            : 'Beleza. Me manda os produtos quando estiver pronto.',
        expressao: 'lista-montada',
      }
    default:
      return { texto: `Estou aqui, pode falar comigo. ${lista}`, expressao: 'lista-montada' }
  }
}

export function processarConversa(
  base: BaseMavi,
  pedido: PedidoConversa,
  opcoes: OpcoesConversa = {},
): RespostaConversa {
  const agora = opcoes.agora ?? new Date()
  const estadoRevalidado = revalidarEstado(base, pedido.estado)

  if (opcoes.ativa === false) {
    return finalizar(
      base,
      pedido,
      estadoRevalidado,
      'A Mavi está em modo manual agora. Sua lista continua aqui para você buscar e comparar sem a conversa.',
      [{ tipo: 'modo_manual', motivo: 'desligado' }],
      'manual',
      agora,
      ['mavi_desligada'],
    )
  }

  if (pedido.acao === 'recalcular') {
    return finalizar(
      base,
      pedido,
      estadoRevalidado,
      textoDoTotal(base, estadoRevalidado, agora),
      [],
      'deterministico',
      agora,
    )
  }

  if (pedido.acao === 'escolher_opcao' && pedido.escolha) {
    const estado = aplicarOperacao(base, estadoRevalidado, {
      tipo: 'trocar',
      linhaId: pedido.escolha.linhaId,
      produtoId: pedido.escolha.produtoId,
    })
    return finalizar(base, pedido, estado, textoDoTotal(base, estado, agora), [], 'deterministico', agora)
  }

  if (pedido.acao === 'editar_lista' && pedido.operacao) {
    const estado = aplicarOperacao(base, estadoRevalidado, pedido.operacao)
    return finalizar(base, pedido, estado, textoDoTotal(base, estado, agora), [], 'deterministico', agora)
  }

  const mensagem = pedido.mensagem?.trim() ?? ''
  if (!mensagem) {
    return finalizar(
      base,
      pedido,
      estadoRevalidado,
      textoDoTotal(base, estadoRevalidado, agora),
      [],
      'deterministico',
      agora,
    )
  }

  const parser = parsearMensagemRegras(mensagem)

  switch (parser.acao) {
    case 'conversa': {
      const conversa = textoConversa(parser.alvoTermo, estadoRevalidado)
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        conversa.texto,
        [],
        'deterministico',
        agora,
        [],
        conversa.expressao,
      )
    }
    case 'faq': {
      const faq = faqDoSite(base, parser.faqId ?? 'como_funciona')
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        faq.texto,
        [{ tipo: 'faq', perguntaId: parser.faqId ?? 'como_funciona', ...faq }],
        'deterministico',
        agora,
      )
    }
    case 'maiores_diferencas': {
      const itens = maioresDiferencas(base, 10, agora)
      const primeira = itens[0]
      const texto = primeira
        ? `A maior diferença agora é ${brl(primeira.diferencaCentavos)} em ${primeira.nome}: ${brl(primeira.menor.precoCentavos)} no ${primeira.menor.mercadoNome} e ${brl(primeira.maior.precoCentavos)} no ${primeira.maior.mercadoNome}, com coleta de ${dataCurta(primeira.menor.coletadoEm)}.`
        : 'Não encontrei diferenças comparáveis na base atual.'
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        texto,
        [{ tipo: 'maiores_diferencas', itens }],
        'deterministico',
        agora,
      )
    }
    case 'comparar_total':
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        textoDoTotal(base, estadoRevalidado, agora),
        [],
        'deterministico',
        agora,
      )
    case 'buscar_produto':
    case 'comparar_produto': {
      const item = parser.itens[0]
      if (!item) break
      const linha = resolverItem(base, pedidoDoItem(item, `${pedido.idMensagem}-busca`, mensagem))
      if (linha.estado.tipo === 'resolvido') {
        const comparado = produtoComparado(base, linha.estado.produtoId, agora)
        const menor = comparado?.ofertas[0]
        const texto = menor
          ? `Achei ${comparado?.produto.nome}. O menor preço é ${brl(menor.precoCentavos)} no ${menor.mercadoNome}, fonte ${menor.fonte}, coleta de ${dataCurta(menor.coletadoEm)}.`
          : 'Achei o produto, mas sem oferta disponível na base atual.'
        return finalizar(
          base,
          pedido,
          estadoRevalidado,
          texto,
          comparado ? [{ tipo: 'produto', ...comparado }] : [],
          'deterministico',
          agora,
        )
      }
      const estado = adicionarItens(base, estadoRevalidado, [item], pedido.idMensagem, mensagem)
      return finalizar(
        base,
        pedido,
        estado,
        linha.estado.tipo === 'ambiguo'
          ? 'Achei mais de uma opção que muda o preço. Qual você quer?'
          : 'Não achei esse item do jeito pedido. Deixei ele pendente na lista com alternativas, sem trocar escondido.',
        [],
        'deterministico',
        agora,
      )
    }
    case 'remover': {
      const alvos = linhasDoAlvo(estadoRevalidado, parser.alvoTermo)
      if (alvos.length !== 1) {
        return finalizar(
          base,
          pedido,
          estadoRevalidado,
          alvos.length === 0
            ? 'Não achei esse item na sua lista. Confira a lista e toque no item para remover.'
            : 'Achei mais de um item parecido. Qual você quer tirar? Toque no item certo da lista.',
          [],
          'deterministico',
          agora,
          ['remocao_ambigua'],
        )
      }
      const estado = aplicarOperacao(base, estadoRevalidado, {
        tipo: 'remover',
        linhaId: alvos[0].pedido.linhaId,
      })
      return finalizar(base, pedido, estado, textoDoTotal(base, estado, agora), [], 'deterministico', agora)
    }
    case 'mudar_quantidade': {
      const alvos = linhasDoAlvo(estadoRevalidado, parser.alvoTermo)
      if (alvos.length !== 1 || !parser.novaQuantidade) {
        return finalizar(
          base,
          pedido,
          estadoRevalidado,
          'Não consegui identificar um único item para mudar a quantidade. Toque no item da lista para ajustar.',
          [],
          'deterministico',
          agora,
          ['quantidade_ambigua'],
        )
      }
      const estado = aplicarOperacao(base, estadoRevalidado, {
        tipo: 'mudar_quantidade',
        linhaId: alvos[0].pedido.linhaId,
        quantidade: parser.novaQuantidade,
      })
      return finalizar(base, pedido, estado, textoDoTotal(base, estado, agora), [], 'deterministico', agora)
    }
    case 'trocar': {
      const alvos = linhasDoAlvo(estadoRevalidado, parser.alvoTermo)
      const item = parser.itens[0]
      if (alvos.length !== 1 || !item) {
        return finalizar(
          base,
          pedido,
          estadoRevalidado,
          'Não consegui identificar um único item para trocar. Toque no item da lista e escolha a alternativa.',
          [],
          'deterministico',
          agora,
          ['troca_ambigua'],
        )
      }
      const alvo = alvos[0]
      const novaLinha = resolverItem(base, {
        ...pedidoDoItem(item, alvo.pedido.linhaId, mensagem),
        quantidadeCompra: alvo.pedido.quantidadeCompra,
      })
      const estado = {
        ...estadoRevalidado,
        linhas: estadoRevalidado.linhas.map((linha) =>
          linha.pedido.linhaId === alvo.pedido.linhaId ? novaLinha : linha,
        ),
      }
      return finalizar(base, pedido, estado, textoDoTotal(base, estado, agora), [], 'deterministico', agora)
    }
    case 'montar_lista':
    case 'adicionar': {
      const estado = adicionarItens(base, estadoRevalidado, parser.itens, pedido.idMensagem, mensagem)
      return finalizar(base, pedido, estado, textoDoTotal(base, estado, agora), [], 'deterministico', agora)
    }
    case 'fora_escopo':
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        'Isso eu não sei fazer. Eu monto sua lista, comparo preços entre mercados de Cascavel e mostro as maiores diferenças. Tenta assim: arroz 5kg, 2 leites e café 500g.',
        [],
        'deterministico',
        agora,
        ['fora_escopo'],
      )
    case 'nao_entendi': {
      if (parser.itens.length > 0) {
        const estado = adicionarItens(base, estadoRevalidado, parser.itens, pedido.idMensagem, mensagem)
        return finalizar(
          base,
          pedido,
          estado,
          'Montei o que consegui entender. Confira a lista e toque em um item para trocar ou completar.',
          [],
          'deterministico',
          agora,
          ['entendimento_parcial'],
        )
      }
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        'Hmm, não entendi essa parte. Eu monto lista e comparo preços entre mercados de Cascavel. Tenta assim: arroz 5kg, feijão carioca, 2 leites e café 500g.',
        [],
        'deterministico',
        agora,
        ['nao_entendi'],
      )
    }
  }

  return finalizar(
    base,
    pedido,
    estadoRevalidado,
    'Hmm, não entendi essa parte. Eu monto lista e comparo preços entre mercados de Cascavel.',
    [],
    'deterministico',
    agora,
    ['nao_entendi'],
  )
}
