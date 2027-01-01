import type { BaseMavi } from './base'
import { naoEntendidosSeguidos } from './contexto'
import type { EstadoMavi, ExpressaoMavi, ItemNaoEncontrado, LinhaMavi } from './contratos'
import { compararTotal, linhaCard } from './ferramentas'
import type { AdicaoDeItens } from './portao-existencia'
import { acharCanonico, rotuloCanonico } from './produtos-canonicos'
import { ehTipoDeFallback, textoDeFallback } from './textos-fallback'
import { juntar, textoDosSemPreco, textoDoTotalSemPreco } from './textos-sem-preco'
import { tiposDisponiveis, type TiposDoGenerico } from './tipos-disponiveis'
import { aplicarSinonimos } from './vocabulario'

// Texto final é template com números vindos dos cards; nenhum modelo escreve
// preço, mercado, data ou total.

export const brl = (centavos: number): string =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const dataCurta = (iso: string | null): string =>
  iso ? iso.slice(0, 10).split('-').reverse().join('/') : 'data não informada'

const semPrecoNaLista = ({ linhas }: EstadoMavi): string[] =>
  linhas.flatMap(({ estado }) => (estado.tipo === 'sem_preco' ? [rotuloCanonico(estado)] : []))

// Montar a lista e comparar são dois momentos: primeiro a lista de compras,
// sem preço; a comparação só aparece quando a pessoa toca em Comparar
// preços (recalcular) ou pede a comparação na conversa. Ajuste na lista se
// confirma em uma frase curta: a contagem só entra quando ajuda (pendência).
export function textoDaLista(estado: EstadoMavi, prefixo = 'Sua lista continua aqui.'): string {
  if (estado.linhas.length === 0) {
    return 'Sua lista está vazia. Me diga os produtos, por exemplo: arroz 5kg, feijão carioca, 2 leites e café 500g.'
  }
  const pendentes = estado.linhas.filter(
    (l) => l.estado.tipo === 'ambiguo' || l.estado.tipo === 'nao_encontrado',
  ).length
  const pendente =
    pendentes > 0
      ? ` ${pendentes} ${pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha na lista.`
      : ''
  return `${prefixo}${pendente}`
}

/** Sem preço de propósito: este texto sai junto com a lista, antes da comparação. */
export function textoDosNaoEncontrados(itens: ItemNaoEncontrado[]): string {
  if (itens.length === 0) return ''
  const nomes = juntar(
    itens.map((item) => item.termo),
    'nem',
  )
  const entrou = itens.length === 1 ? 'não entrou na lista' : 'não entraram na lista'
  const parecidos = itens
    .filter((item) => item.alternativas.length > 0)
    .map((item) => ` Parecido com ${item.termo}, existe: ${item.alternativas.join('; ')}.`)
  const convite =
    parecidos.length > 0
      ? ' Se algum servir, escolha e me mande o nome, ou me dê mais detalhe do que você procura.'
      : ' Se quiser, me dê mais detalhe ou outro nome do produto que eu procuro de novo.'
  return `Não encontrei ${nomes} no Mercavel, por isso ${entrou}.${parecidos.join('')}${convite}`
}

/**
 * Só para linhas criadas nesta mensagem, senão a explicação se repete a cada
 * resposta. Uma linha curta: o tipo que entrou e os outros que dá para pedir.
 * No catálogo, o primeiro tipo é o que entrou como padrão; no dataset, os
 * tipos são os comuns do produto, sem prometer que o Mercavel tem.
 */
export function textoDosTipos(base: BaseMavi, novas: LinhaMavi[]): string {
  const genericos = novas
    .map((linha) => tiposDisponiveis(base, linha))
    .filter((tipos): tipos is TiposDoGenerico => tipos !== null)
  const primeiro = genericos.find(({ origem }) => origem === 'catalogo') ?? genericos[0]
  if (!primeiro || primeiro.tipos.length < 2) return ''
  const [escolhido, ...outros] = primeiro.tipos
  if (primeiro.origem === 'catalogo') {
    return `Peguei o ${escolhido}, que é o padrão. Tem ${juntar(outros, 'e')} também, se quiser trocar.`
  }
  return `De ${primeiro.nome} tem ${juntar(primeiro.tipos, 'e')}; se quiser um tipo específico, é só dizer.`
}

/**
 * Nome para a confirmação, com acento: o termo do pedido é normalizado
 * ("cafe", "feijao carioca"); o dataset canônico guarda a grafia certa. Fora dele,
 * vale o produto que casou: repetir o digitado esconderia uma correção errada.
 */
export const nomeDaLinha = (base: BaseMavi, linha: LinhaMavi): string => {
  const { pedido, estado } = linha
  if (estado.tipo === 'sem_preco') return rotuloCanonico(estado)
  const canonico =
    acharCanonico(pedido.termo, pedido.textoOriginal) ?? acharCanonico(aplicarSinonimos(pedido.termo))
  if (canonico) {
    return canonico.variante ? `${canonico.produto.nome} ${canonico.variante}` : canonico.produto.nome
  }
  return estado.tipo === 'resolvido' || estado.tipo === 'por_kg' ? rotuloDoCasado(base, linha) : pedido.termo
}

const rotuloDoCasado = (base: BaseMavi, linha: LinhaMavi): string =>
  linhaCard(base, linha).rotulo.replace(/\s*\(mais barato de cada mercado\)/i, '')

/** "Café" no meio da frase vira "café". */
export function nomeNaFrase(base: BaseMavi, linha: LinhaMavi): string {
  const nome = nomeDaLinha(base, linha)
  return nome.charAt(0).toLowerCase() + nome.slice(1)
}

const capitalizar = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)

/**
 * Confirmação curta do que entrou, com a fórmula rodando pelo total da lista:
 * mensagens seguidas não repetem a mesma frase. Rotação determinística, sem
 * modelo: o índice é o número de itens da lista depois da adição.
 */
function confirmacaoDeAdicao(base: BaseMavi, novas: LinhaMavi[], totalDeItens: number): string {
  const nomes = novas.map((linha) => nomeDaLinha(base, linha))
  const juntos = juntar(nomes, 'e')
  const minusculo = juntos.charAt(0).toLowerCase() + juntos.slice(1)
  const modelos = [
    `${capitalizar(juntos)} na lista.`,
    nomes.length > 1 ? `${capitalizar(juntos)} entraram.` : `${capitalizar(juntos)} entrou.`,
    `Coloquei ${minusculo} na lista.`,
  ]
  return modelos[totalDeItens % modelos.length]
}

export function textoAposAdicionar(base: BaseMavi, adicao: AdicaoDeItens): string {
  const { estado, novas, entraram, rejeitados, semPreco } = adicao
  const naoEncontrados = textoDosNaoEncontrados(rejeitados)
  if (entraram === 0) {
    if (naoEncontrados && estado.linhas.length === 0) return naoEncontrados
    return [naoEncontrados, textoDaLista(estado)].filter(Boolean).join(' ')
  }
  const partes: string[] = []
  // Item sem preço já se confirma no texto dele (textoDosSemPreco); repetir o
  // nome na confirmação curta só duplicaria a frase.
  const confirmaveis = novas.filter((linha) => linha.estado.tipo !== 'sem_preco')
  if (confirmaveis.length > 0) partes.push(confirmacaoDeAdicao(base, confirmaveis, estado.linhas.length))
  else if (novas.length === 0) partes.push('Atualizei a quantidade na lista.')
  const dosSemPreco = textoDosSemPreco(semPreco)
  if (dosSemPreco) partes.push(dosSemPreco)
  const dosTipos = textoDosTipos(base, novas)
  if (dosTipos) partes.push(dosTipos)
  const pendentes = estado.linhas.filter(
    (l) => l.estado.tipo === 'ambiguo' || l.estado.tipo === 'nao_encontrado',
  ).length
  if (pendentes > 0) {
    partes.push(
      `${pendentes} ${pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha na lista.`,
    )
  } else if (
    // Convite a comparar com parcimônia: só na mensagem em que a lista ganha
    // corpo (cruza para 3 itens) e só se algo dela tem preço.
    estado.linhas.length - novas.length < 3 &&
    estado.linhas.length >= 3 &&
    semPrecoNaLista(estado).length < estado.linhas.length
  ) {
    partes.push('Quando quiser, toca em Comparar preços que eu mostro onde sai mais barato.')
  }
  if (naoEncontrados) partes.push(naoEncontrados)
  return partes.join(' ')
}

/** Diz o que entrou no lugar, pelo rótulo real; se a troca deu no mesmo produto, não finge que trocou. */
export function textoDaTroca(base: BaseMavi, estado: EstadoMavi, antes: LinhaMavi, nova: LinhaMavi): string {
  const rotulo = rotuloDoCasado(base, nova)
  const deuNoMesmo = JSON.stringify(antes.estado) === JSON.stringify(nova.estado)
  const semPreco = nova.estado.tipo === 'sem_preco' ? [rotuloCanonico(nova.estado)] : []
  return [
    textoDaLista(estado, deuNoMesmo ? `Na sua lista já é ${rotulo}.` : `Troquei: agora é ${rotulo}.`),
    textoDosSemPreco(semPreco),
    textoDosTipos(base, [nova]),
  ]
    .filter(Boolean)
    .join(' ')
}

export function textoDosRetirados(termos: string[]): string {
  return termos.length > 0 ? ` Tirei da sua lista o que não existe no Mercavel: ${termos.join(', ')}.` : ''
}

export function textoDoTotal(base: BaseMavi, estado: EstadoMavi, agora: Date): string {
  const totais = compararTotal(base, estado, agora)
  const semPreco = semPrecoNaLista(estado)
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
      const avisoSemPreco = semPreco.length > 0 ? ` ${textoDosSemPreco(semPreco)}` : ''
      return `Comparei o que consegui, mas ${pendentes} ${pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha. Por isso o total ainda é parcial: confira a lista e toque no item pendente.${avisoSemPreco}`
    }
    if (semPreco.length > 0) return textoDoTotalSemPreco(semPreco)
    return 'Comparei o que consegui, mas nenhum mercado tem a lista completa na base atual. Separei os totais parciais e mostrei o que falta em cada um.'
  }
  if (semPreco.length > 0 && semPreco.length === estado.linhas.length) {
    return `Não há o que comparar por enquanto. ${textoDosSemPreco(semPreco)}`
  }
  if (estado.linhas.length > 0) {
    return 'Guardei os itens na lista, mas ainda não há total para comparar. Confira as opções e complete o que faltar.'
  }
  return 'Sua lista está vazia. Me diga os produtos, por exemplo: arroz 5kg, feijão carioca, 2 leites e café 500g.'
}

export function textoConversa(
  tipo: string | null,
  estado: EstadoMavi,
): { texto: string; expressao: ExpressaoMavi } {
  if (ehTipoDeFallback(tipo)) {
    return { texto: textoDeFallback(tipo, naoEntendidosSeguidos(estado)), expressao: 'pensando' }
  }
  const itens = estado.linhas.length
  const lista =
    itens > 0
      ? `Sua lista com ${itens} ${itens === 1 ? 'item' : 'itens'} continua aqui.`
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
    case 'quem_criou':
      return {
        texto: `Quem me criou foi o Sérgio Meyer, que também fez o Mercavel. Estou aqui para te ajudar a montar a lista de compras e comparar os preços nos mercados de Cascavel. ${lista}`,
        expressao: 'lista-montada',
      }
    case 'fora_do_mercado':
      return {
        texto: `Isso eu não procuro: aqui é só compra de supermercado, então não coloquei nada na lista. ${lista}`,
        expressao: 'qual-voce-quer',
      }
    case 'reacao_nao_sabe':
      return {
        texto:
          'Pois é, essa me escapou! Por enquanto eu só entendo de compras. Nisso eu ajudo: posso montar sua lista, acrescentar um produto ou comparar preços nos mercados de Cascavel. Por onde a gente começa?',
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
      const nomes = estado.linhas
        .map((l) => (l.estado.tipo === 'sem_preco' ? rotuloCanonico(l.estado) : l.pedido.termo))
        .join(', ')
      return {
        texto: `Na sua lista tem ${itens} ${itens === 1 ? 'item' : 'itens'}: ${nomes}. Quer acrescentar ou tirar alguma coisa?`,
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
    case 'correcao_vaga':
      return {
        texto:
          'Poxa, desculpa. Me diz o que você queria no lugar — ou fala “desfaz” que eu volto a última alteração.',
        expressao: 'pensando',
      }
    case 'recusa_proposta':
      return {
        texto: 'Tudo bem, não coloquei nada. Se quiser, me diz os produtos e eu monto do seu jeito.',
        expressao: 'qual-voce-quer',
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
        const [nome] = tipo.slice(5).split(' ')
        const bonito = nome.charAt(0).toUpperCase() + nome.slice(1)
        return { texto: `Prazer, ${bonito}! Eu sou a Mavi. ${lista}`, expressao: 'lista-montada' }
      }
      return { texto: `Estou aqui, pode falar comigo. ${lista}`, expressao: 'lista-montada' }
  }
}
