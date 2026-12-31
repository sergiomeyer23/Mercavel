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

// Montar a lista e comparar são dois momentos: primeiro a lista de compras,
// sem preço; a comparação só aparece quando a pessoa toca em Comparar
// preços (recalcular) ou pede a comparação na conversa.
function textoDaLista(estado: EstadoMavi, prefixo = 'Pronto, montei sua lista de compras.'): string {
  const itens = estado.linhas.length
  if (itens === 0) {
    return 'Sua lista está vazia. Me diga os produtos, por exemplo: arroz 5kg, feijão carioca, 2 leites e café 500g.'
  }
  const pendentes = estado.linhas.filter(
    (l) => l.estado.tipo === 'ambiguo' || l.estado.tipo === 'nao_encontrado',
  ).length
  const pendente =
    pendentes > 0
      ? ` ${pendentes} ${pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha na lista.`
      : ''
  return `${prefixo} Ela está com ${itens} ${itens === 1 ? 'item' : 'itens'}, guardada na sua lista de compras.${pendente} Quer acrescentar mais alguma coisa ou tocar em Comparar preços para ver o menor preço em cada mercado?`
}

function textoDoTotal(base: BaseMavi, estado: EstadoMavi, agora: Date): string {
  const totais = compararTotal(base, estado, agora)
  const melhor = totais.completos[0]
  if (melhor) {
    const divisao = totais.divisao
      ? ` Dividindo em dois mercados, sai por ${brl(totais.divisao.totalCentavos)} e economiza ${brl(totais.divisao.economiaCentavos)}.`
      : ''
    return `Comparei sua lista. O menor total completo é ${brl(melhor.totalCentavos)} no ${melhor.mercadoNome}, com coleta mais antiga de ${dataCurta(melhor.dataMaisAntiga)}.${divisao} Confira os itens e toque para trocar o que quiser.`
  }
  if (totais.incompletos.length > 0) {
    const pendentes = estado.linhas.filter(
      (l) => l.estado.tipo === 'ambiguo' || l.estado.tipo === 'nao_encontrado',
    ).length
    if (pendentes > 0) {
      return `Comparei o que consegui, mas ${pendentes} ${pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha. Por isso o total ainda é parcial: confira a lista e toque no item pendente.`
    }
    return 'Comparei o que consegui, mas nenhum mercado tem a lista completa na base atual. Separei os totais parciais e mostrei o que falta em cada um.'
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
      ? `Sua lista com ${itens} ${itens === 1 ? 'item' : 'itens'} continua aqui. Quer acrescentar alguma coisa ou tocar em Comparar preços?`
      : 'Me manda os produtos do jeito que você fala, tipo “arroz 5kg, 2 leites e café 500g”, que eu monto sua lista de compras. Depois você toca em Comparar preços e eu busco cada item nos mercados de Cascavel.'
  switch (tipo) {
    case 'saudacao':
      return { texto: `Oi! Que bom te ver por aqui. ${lista}`, expressao: 'lista-montada' }
    case 'como_esta':
      return { texto: `Estou bem, pronta para economizar com você. ${lista}`, expressao: 'lista-montada' }
    case 'obrigado':
      return {
        texto:
          itens > 0
            ? 'Imagina! Sua lista continua guardada aqui. Quando quiser, toca em Comparar preços ou me manda mais itens.'
            : 'Imagina! Quando quiser, me manda os produtos que eu monto sua lista.',
        expressao: 'lista-montada',
      }
    case 'tchau':
      return {
        texto:
          itens > 0
            ? 'Tchau! Sua lista fica guardada aqui para quando você voltar. Boa compra!'
            : 'Tchau! Quando for ao mercado, passa aqui que a gente monta a lista antes.',
        expressao: 'lista-montada',
      }
    case 'quem_e_voce':
      return {
        texto:
          'Eu sou a Mavi, a assistente de compras do Mercavel. Você conversa comigo, eu monto sua lista de compras e, quando você toca em Comparar preços, busco os itens nos mercados de Cascavel e mostro onde sai mais barato, com fonte e data de cada preço.',
        expressao: 'qual-voce-quer',
      }
    case 'ajuda':
      return {
        texto:
          'Você pode conversar comigo e me mandar os produtos (“arroz 5kg, feijão, 2 leites”) que eu monto sua lista de compras, sem preço. Dá para corrigir falando “tira o café”, perguntar “o que tem na minha lista?” e, quando estiver pronta, tocar em Comparar preços.',
        expressao: 'qual-voce-quer',
      }
    case 'elogio':
      return { texto: `Obrigada! Fico feliz. ${lista}`, expressao: 'achou-economia' }
    case 'confirmacao':
      return {
        texto:
          itens > 0
            ? 'Beleza. Vai acrescentar mais alguma coisa ou já toca em Comparar preços?'
            : 'Beleza. Me manda os produtos quando estiver pronto.',
        expressao: 'lista-montada',
      }
    case 'minha_lista': {
      if (itens === 0)
        return {
          texto: 'Sua lista está vazia por enquanto. Me manda os produtos que eu começo a montar.',
          expressao: 'lista-vazia',
        }
      const nomes = estado.linhas.map((l) => l.pedido.termo).join(', ')
      return {
        texto: `Na sua lista tem ${itens} ${itens === 1 ? 'item' : 'itens'}: ${nomes}. Quer acrescentar, tirar alguma coisa ou tocar em Comparar preços?`,
        expressao: 'lista-montada',
      }
    }
    case 'sentimento_bem':
      return { texto: `Que bom! Dia bom combina com compra esperta. ${lista}`, expressao: 'achou-economia' }
    case 'sentimento_mal':
      return {
        texto: `Poxa, sinto muito. Deixa a lista comigo que eu facilito: você só me diz os produtos e eu organizo tudo. ${lista}`,
        expressao: 'lista-montada',
      }
    case 'fome':
      return {
        texto:
          'Fome é um ótimo motivo para montar a lista antes de ir ao mercado, senão a gente compra com o estômago. O que você está pensando em comer?',
        expressao: 'qual-voce-quer',
      }
    case 'economizar':
      return {
        texto:
          itens > 0
            ? 'É para isso que eu estou aqui. Sua lista já está montada: toca em Comparar preços que eu mostro o mercado mais barato e, se valer a pena, a divisão em dois mercados.'
            : 'É para isso que eu estou aqui. Me manda sua lista primeiro, sem preço, e depois a gente compara mercado por mercado para você não pagar mais caro à toa.',
        expressao: 'achou-economia',
      }
    case 'caro':
      return {
        texto:
          itens > 0
            ? 'Está caro mesmo, por isso comparar ajuda. Toca em Comparar preços que eu vejo onde sua lista sai mais barata.'
            : 'Está caro mesmo. Me manda o que você precisa comprar que eu monto a lista e depois a gente compara onde sai mais barato.',
        expressao: 'pensando',
      }
    case 'nao_sei':
      return {
        texto:
          'Sem problema, a gente descobre junto. É compra da semana, do mês ou só faltou alguma coisa em casa? Me diz o que acabou que eu começo a lista.',
        expressao: 'qual-voce-quer',
      }
    case 'sugestao':
      return {
        texto:
          'Posso sugerir pelo básico que costuma faltar: arroz, feijão, leite, café, ovos e papel higiênico. Quer que eu comece a lista com algum desses ou prefere me dizer o que acabou aí?',
        expressao: 'qual-voce-quer',
      }
    case 'reclamacao':
      return {
        texto:
          'Você tem razão de reclamar, me desculpa. Me conta o que ficou ruim que eu corrijo agora: foi a lista, algum item errado ou a comparação?',
        expressao: 'pensando',
      }
    case 'risada':
      return { texto: `Adoro quando a compra começa leve assim. ${lista}`, expressao: 'achou-economia' }
    case 'piada':
      return {
        texto:
          'Por que o arroz foi ao mercado sozinho? Porque ele queria sair do pacote e conhecer preços novos. Tá, eu sou melhor comparando lista do que contando piada. Bora montar a sua?',
        expressao: 'achou-economia',
      }
    case 'sobre_mavi':
      return {
        texto:
          'Eu moro aqui no Mercavel, em Cascavel, e minha idade é a da sua próxima lista: novinha. Meu trabalho é conversar com você, montar sua lista de compras e comparar os preços quando você pedir.',
        expressao: 'qual-voce-quer',
      }
    case 'adiciona_isso':
      return {
        texto: 'Adiciono sim, só me diz o nome do produto para eu não colocar a coisa errada na sua lista.',
        expressao: 'qual-voce-quer',
      }
    default:
      if (tipo?.startsWith('nome:')) {
        const nome = tipo.slice(5)
        const bonito = nome.charAt(0).toUpperCase() + nome.slice(1)
        return { texto: `Prazer, ${bonito}! Eu sou a Mavi. ${lista}`, expressao: 'lista-montada' }
      }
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
    return finalizar(
      base,
      pedido,
      estado,
      textoDaLista(estado, 'Pronto, ajustei sua lista.'),
      [],
      'deterministico',
      agora,
    )
  }

  if (pedido.acao === 'editar_lista' && pedido.operacao) {
    const estado = aplicarOperacao(base, estadoRevalidado, pedido.operacao)
    return finalizar(
      base,
      pedido,
      estado,
      textoDaLista(estado, 'Pronto, ajustei sua lista.'),
      [],
      'deterministico',
      agora,
    )
  }

  const mensagem = pedido.mensagem?.trim() ?? ''
  if (!mensagem) {
    return finalizar(
      base,
      pedido,
      estadoRevalidado,
      textoDaLista(estadoRevalidado, 'Sua lista continua aqui.'),
      [],
      'deterministico',
      agora,
    )
  }

  const parser = parsearMensagemRegras(mensagem)

  switch (parser.acao) {
    case 'conversa': {
      if (parser.alvoTermo === 'limpar_lista') {
        const estado = { ...estadoRevalidado, linhas: [] }
        return finalizar(
          base,
          pedido,
          estado,
          'Pronto, limpei sua lista de compras. Me manda os produtos quando quiser começar outra.',
          [],
          'deterministico',
          agora,
          [],
          'lista-vazia',
        )
      }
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
      if (linha.estado.tipo === 'por_kg') {
        // Pergunta de preço de corte não entra na lista: responde o quilo com
        // mercado, fonte e data, como manda a regra de preço.
        const menor = linhaCard(base, linha, agora).ofertasPorKg[0]
        const texto = menor
          ? `O quilo de ${linha.estado.rotulo} está a partir de ${brl(menor.precoKgCentavos)} no ${menor.mercadoNome}, fonte ${menor.fonte}, coleta de ${dataCurta(menor.coletadoEm)}.`
          : 'Achei o corte, mas sem oferta por quilo na base atual.'
        return finalizar(base, pedido, estadoRevalidado, texto, [], 'deterministico', agora)
      }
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
      if (parser.termosNegados && parser.termosNegados.length > 1) {
        const { estado, aviso } = retirarNegados(base, estadoRevalidado, parser.termosNegados)
        const texto = textoDaLista(estado, 'Pronto, ajustei sua lista.') + aviso
        return finalizar(base, pedido, estado, texto, [], 'deterministico', agora)
      }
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
      return finalizar(
        base,
        pedido,
        estado,
        textoDaLista(estado, 'Pronto, ajustei sua lista.'),
        [],
        'deterministico',
        agora,
      )
    }
    case 'mudar_quantidade': {
      // Sem alvo nomeado ("muda pra 3 kg"), a edição é na última linha, que é
      // o item em contexto na conversa.
      const ultima = estadoRevalidado.linhas.at(-1)
      const alvos = parser.alvoTermo
        ? linhasDoAlvo(estadoRevalidado, parser.alvoTermo)
        : ultima
          ? [ultima]
          : []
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
      const alvo = alvos[0]
      const novoPedido = {
        ...alvo.pedido,
        quantidadeCompra: parser.novaQuantidade,
        ...(parser.novaUnidade ? { unidadeCompra: parser.novaUnidade } : {}),
      }
      const estado = {
        ...estadoRevalidado,
        linhas: estadoRevalidado.linhas.map((linha) =>
          linha.pedido.linhaId === alvo.pedido.linhaId ? resolverItem(base, novoPedido) : linha,
        ),
      }
      return finalizar(
        base,
        pedido,
        estado,
        textoDaLista(estado, 'Pronto, ajustei sua lista.'),
        [],
        'deterministico',
        agora,
      )
    }
    case 'trocar': {
      // "troca por pernil" sem nomear o antigo: a linha em contexto é a última.
      const ultima = estadoRevalidado.linhas.at(-1)
      const alvos = parser.alvoTermo
        ? linhasDoAlvo(estadoRevalidado, parser.alvoTermo)
        : ultima
          ? [ultima]
          : []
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
      return finalizar(
        base,
        pedido,
        estado,
        textoDaLista(estado, 'Pronto, ajustei sua lista.'),
        [],
        'deterministico',
        agora,
      )
    }
    case 'montar_lista':
    case 'adicionar': {
      const semNegados = retirarNegados(base, estadoRevalidado, parser.termosNegados ?? [])
      const estado = adicionarItens(base, semNegados.estado, parser.itens, pedido.idMensagem, mensagem)
      const texto = textoDaLista(estado) + semNegados.aviso
      return finalizar(base, pedido, estado, texto, [], 'deterministico', agora)
    }
    case 'fora_escopo':
      return finalizar(
        base,
        pedido,
        estadoRevalidado,
        'Essa parte eu não sei, mas conversar comigo você pode. Meu forte é montar sua lista de compras e, quando você tocar em Comparar preços, buscar cada item nos mercados de Cascavel. O que você precisa comprar?',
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
          'Entendi uma parte e já coloquei na sua lista. Confira os itens e me diz o que faltou que eu completo.',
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
        'Hmm, não entendi essa parte, mas estou aqui. Você quer montar uma lista, acrescentar um produto ou comparar os preços da lista que já tem?',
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
    'Hmm, não entendi essa parte, mas estou aqui. Você quer montar uma lista ou comparar os preços da que já tem?',
    [],
    'deterministico',
    agora,
    ['nao_entendi'],
  )
}
