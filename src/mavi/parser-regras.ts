import { lerAtributos, semAtributos } from './atributos'
import { normalizarTexto } from './base'
import { combustiveisDaMensagem } from './combustivel-na-mensagem'
import type { ItemParser, SaidaParser } from './contratos'
import { lerItensDaLista, limparTermo, parsearItem, type LeituraDaLista } from './item-parser'
import { lerNumero, normalizarComMedidas } from './medidas'
import { conversaDaMensagem, faqDaMensagem } from './papo'
import { acharCanonico } from './produtos-canonicos'
import { TERMOS_CONHECIDOS, temTermoConhecido } from './vocabulario'

// Parser determinístico da Fase 1. Ele resolve lista separável, comando simples,
// FAQ e pedidos diretos. Prosa bagunçada volta como nao_entendi com cobertura
// baixa: na Fase 3 esse é o ponto onde o LLM entra, sem mudar o contrato.

function saida(parcial: Partial<SaidaParser>): SaidaParser {
  return {
    acao: 'nao_entendi',
    itens: [],
    alvoLinhaId: null,
    alvoTermo: null,
    novaQuantidade: null,
    faqId: null,
    confianca: 0.5,
    cobertura: 0,
    ...parcial,
  }
}

const PEDIDO_GENTIL = '(?:(?:pode|poderia|por favor|da pra|quero|queria|preciso|vou|voce)\\s+)*'
const ARTIGO = '(?:(?:o|a|os|as)\\s+)?'

// "tira manchas" e "tira limo" são produtos de limpeza, não comando.
const REMOVER = new RegExp(
  `^${PEDIDO_GENTIL}(?:tir(?:a|ar|e)|remov(?:e|er|a)|retir(?:a|ar|e)|exclu(?:i|ir|a)|apag(?:a|ar|ue)|risc(?:a|ar))\\s+(?!manchas?\\b|limo\\b)${ARTIGO}(.+)$`,
)
const SOMAR = /^(?:coloca|adiciona|poe|bota|acrescenta)\s+mais\s+(um|uma|\d+)\s+(.+)$/
const MUDAR_QUANTIDADE = new RegExp(
  `^${PEDIDO_GENTIL}(?:mud(?:a|ar|e)|alter(?:a|ar|e)|coloc(?:a|ar)|deix(?:a|ar|e)|aument(?:a|ar|e)|diminu(?:i|ir|a)|reduz(?:e|ir|a))\\s+${ARTIGO}(.+?)\\s+(?:para|pra)\\s+(\\S+?)(?:\\s+(pacotes?|caixas?|fardos?|bandejas?|duzias?|unidades?|kg|g|l|ml))?$`,
)
// "muda pra 3 kg": sem nomear o item, a edição é na linha em contexto.
const MUDAR_QUANTIDADE_SEM_ALVO = new RegExp(
  `^${PEDIDO_GENTIL}(?:mud(?:a|ar|e)|alter(?:a|ar|e)|aument(?:a|ar|e)|coloc(?:a|ar)|deix(?:a|ar|e))\\s+(?:para|pra)\\s+(\\S+?)(?:\\s+(kg|g|l|ml))?$`,
)
const TROCAR_SEM_ALVO = new RegExp(
  `^${PEDIDO_GENTIL}(?:troc(?:a|ar)|troque|substitu(?:i|ir|a))\\s+(?:pel[oa]s?|por)\\s+(.+)$`,
)
// "o leite pode ser desnatado": declaração que edita o item que já está na lista.
const DECLARAR_NO_ITEM = new RegExp(`^${ARTIGO}(.+?)\\s+pode ser\\s+(.+)$`)
const TROCAR = new RegExp(
  `^${PEDIDO_GENTIL}(?:troc(?:a|ar)|troque|substitu(?:i|ir|a))\\s+${ARTIGO}(.+?)\\s+(?:pel[oa]s?|por)\\s+(.+)$`,
)
const EXPRESSAO_DE_PRECO =
  'comparar|compara|preco|valor d[oae]s?|menor preco|mais barat[oa]|quanto (?:custam?|ta|tao|esta|estao|e|deu|da|sai|fica|ficou|vale)'
const PERGUNTA_DE_PRECO = new RegExp(`\\b(?:${EXPRESSAO_DE_PRECO})\\b`)
const PERGUNTA_DE_TOTAL = /\b(total|qual mercado|onde sai mais barato|fecha a conta)\b/
// "quanto vou gastar?", "quanto ficou tudo?": sem produto na frase, a conta é da lista
// inteira. Com produto ("quanto fica o leite") continua sendo pergunta de preço.
const TOTAL_SEM_PRODUTO =
  /^(?:e )?(?:me (?:diz|fala) )?quanto (?:que )?(?:eu )?(?:vou gastar|gastar|gasto|fica|ficou|deu|da|sai|saiu)(?: (?:tudo|isso|isso tudo|no total|ao todo|a lista|a compra|agora|ate agora))*$/
const PALAVRAS_DA_PERGUNTA = new RegExp(
  `\\b(?:qual o|qual a|qual e|me diz|me fala|onde|ta|quilo d[oae]s?|preco d[oae]s?|${EXPRESSAO_DE_PRECO})\\b`,
  'g',
)

function lerPergunta(mensagem: string, texto: string): SaidaParser | null {
  if (TOTAL_SEM_PRODUTO.test(texto)) {
    return saida({ acao: 'comparar_total', confianca: 0.94, cobertura: 1 })
  }
  const perguntaPreco = PERGUNTA_DE_PRECO.test(texto)
  if ((!perguntaPreco && !PERGUNTA_DE_TOTAL.test(texto)) || /;|,(?!\d)/.test(mensagem)) return null
  // "comparar minha lista" é a lista inteira, não um produto chamado lista
  if (/\b(lista|cesta|total)\b/.test(texto)) {
    return saida({ acao: 'comparar_total', confianca: 0.94, cobertura: 1 })
  }
  const item = parsearItem(normalizarComMedidas(mensagem).replace(PALAVRAS_DA_PERGUNTA, ' '))
  // "compara os preços" é a lista inteira: "preço" não é nome de produto.
  if (item && ['preco', 'precos', 'valor', 'valores'].includes(item.termo)) {
    return saida({ acao: 'comparar_total', confianca: 0.94, cobertura: 1 })
  }
  if (item && perguntaPreco) {
    return saida({ acao: 'comparar_produto', itens: [item], confianca: 0.88, cobertura: 0.9 })
  }
  return saida({ acao: 'comparar_total', confianca: 0.88, cobertura: 1 })
}

function lerRemocao(mensagem: string): SaidaParser | null {
  const achado = normalizarTexto(mensagem.replace(/[,;]/g, ' e ')).match(REMOVER)
  if (!achado) return null
  const alvos = achado[1]
    .split(/ (?:e )+(?!sal\b|sobrecoxas?\b)/)
    .map(limparTermo)
    .filter(Boolean)
  if (alvos.length > 1) {
    return saida({
      acao: 'remover',
      alvoTermo: alvos[0],
      termosNegados: alvos,
      confianca: 0.9,
      cobertura: 1,
    })
  }
  const alvo = alvos[0] ?? ''
  const vago = ['aquele', 'aquela', 'isso', 'esse', 'essa', 'outro', 'outra'].includes(alvo)
  return saida({
    acao: 'remover',
    alvoTermo: alvo,
    confianca: vago ? 0.35 : 0.92,
    cobertura: vago ? 0.5 : 1,
  })
}

function lerTroca(texto: string): SaidaParser | null {
  // "troca por pernil": sem nomear o item antigo, troca a linha em contexto.
  const semAlvo = texto.match(TROCAR_SEM_ALVO)
  if (semAlvo) {
    const item = parsearItem(semAlvo[1])
    if (item) {
      return saida({ acao: 'trocar', alvoTermo: null, itens: [item], confianca: 0.85, cobertura: 1 })
    }
  }
  const achado = texto.match(TROCAR)
  if (!achado) return null
  const alvo = limparTermo(achado[1])
  const item = parsearItem(achado[2])
  // "troca o leite por integral": o destino é um atributo do item atual,
  // não um produto chamado "integral" (que resolvia para iogurte).
  const soAtributo =
    item && (semAtributos(item.termo) === '' || /^(semi|light|diet|zero|organico|em po)$/.test(item.termo))
  if (item && soAtributo) item.termo = `${alvo} ${item.termo}`
  return saida({
    acao: 'trocar',
    alvoTermo: alvo,
    itens: item ? [item] : [],
    confianca: 0.88,
    cobertura: 1,
  })
}

function lerComando(mensagem: string, texto: string): SaidaParser | null {
  const remocao = lerRemocao(mensagem)
  if (remocao) return remocao

  const soma = texto.match(SOMAR)
  if (soma) {
    const item = parsearItem(`${soma[1]} ${soma[2]}`)
    return saida({
      acao: 'adicionar',
      itens: item ? [item] : [],
      alvoTermo: item?.termo ?? limparTermo(soma[2]),
      confianca: 0.9,
      cobertura: 1,
    })
  }

  const mudanca = normalizarComMedidas(mensagem).match(MUDAR_QUANTIDADE)
  const novaQuantidade = mudanca ? lerNumero(mudanca[2]) : null
  if (mudanca && novaQuantidade !== null) {
    const unidade = mudanca[3]
    return saida({
      acao: 'mudar_quantidade',
      alvoTermo: limparTermo(mudanca[1]),
      novaQuantidade,
      novaUnidade:
        unidade === 'kg' || unidade === 'g' || unidade === 'l' || unidade === 'ml' ? unidade : null,
      confianca: 0.9,
      cobertura: 1,
    })
  }

  const semAlvo = normalizarComMedidas(mensagem).match(MUDAR_QUANTIDADE_SEM_ALVO)
  const qtdSemAlvo = semAlvo ? lerNumero(semAlvo[1]) : null
  if (semAlvo && qtdSemAlvo !== null) {
    const unidade = semAlvo[2]
    return saida({
      acao: 'mudar_quantidade',
      alvoTermo: null,
      novaQuantidade: qtdSemAlvo,
      novaUnidade:
        unidade === 'kg' || unidade === 'g' || unidade === 'l' || unidade === 'ml' ? unidade : null,
      confianca: 0.85,
      cobertura: 1,
    })
  }

  const troca = lerTroca(normalizarComMedidas(mensagem))
  if (troca) return troca
  return lerDeclaracao(normalizarComMedidas(mensagem))
}

// "o leite pode ser desnatado": o destino é atributo do item que já está na
// lista (ou outro produto, em "o café pode ser chá").
function lerDeclaracao(texto: string): SaidaParser | null {
  const achado = texto.match(DECLARAR_NO_ITEM)
  if (!achado) return null
  const alvo = limparTermo(achado[1])
  const destino = achado[2].trim()
  const item = parsearItem(destino)
  if (item) {
    const soAtributo =
      semAtributos(item.termo) === '' || /^(semi|light|diet|zero|organico|em po)$/.test(item.termo)
    if (soAtributo) item.termo = `${alvo} ${item.termo}`
    return saida({ acao: 'trocar', alvoTermo: alvo, itens: [item], confianca: 0.85, cobertura: 1 })
  }
  if (
    /^(integral|desnatad[oa]|semi ?desnatad[oa]|light|diet|zero( .*)?|organico|em po|fatiad[oa]|caipira)$/.test(
      destino,
    )
  ) {
    return saida({
      acao: 'trocar',
      alvoTermo: alvo,
      itens: [
        {
          termo: `${alvo} ${destino}`,
          quantidadeCompra: 1,
          unidadeCompra: 'un',
          marca: null,
          tamanhoEmbalagem: null,
          restricoes: [],
          confianca: 0.85,
        },
      ],
      confianca: 0.85,
      cobertura: 1,
    })
  }
  return null
}

function itensConhecidosNaProsa(texto: string): ItemParser[] {
  const { restricoes } = lerAtributos(texto)
  return TERMOS_CONHECIDOS.filter((termo) => new RegExp(`\\b${termo}\\b`).test(texto))
    .slice(0, 30)
    .map((termo) => ({
      termo,
      quantidadeCompra: 1,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes,
      confianca: 0.55,
    }))
}

// Frase comum longa sem produto conhecido não entra na lista como item
// fantasma. Produto desconhecido curto ("quinoa") continua pendente visível.
function pareceFraseComum(texto: string, { itens, totalDeSegmentos }: LeituraDaLista): boolean {
  return (
    totalDeSegmentos === 1 &&
    itens.every((item) => item.termo.split(' ').length > 3) &&
    !temTermoConhecido(texto) &&
    itens.every((item) => !item.tamanhoEmbalagem && !item.marca && item.restricoes.length === 0) &&
    /\b(eu|voce|meu|minha|isso|esta|estou|quero|vou|foi|era|muito|porque|quando|onde|como|qual|quem)\b/.test(
      texto,
    )
  )
}

function lerLista(mensagem: string, texto: string): SaidaParser {
  const ehProsa =
    mensagem.length > 180 ||
    /\b(churrasco|festa|aniversario|pessoas|semana|mes inteiro|compra do mes|vou fazer|preciso montar|sem alcool pra|minha mae|meu pai)\b/.test(
      texto,
    )
  const lista = lerItensDaLista(mensagem)
  const { itens, termosNegados, totalDeSegmentos } = lista
  const contextoNaFrente = /\b(vou fazer|churrasco|pessoas|aniversario|festa)\b/.test(
    normalizarTexto(lista.primeiroSegmento),
  )
  if (ehProsa && (totalDeSegmentos <= 2 || contextoNaFrente)) {
    const conhecidos = itensConhecidosNaProsa(texto)
    return saida({ itens: conhecidos, confianca: 0.45, cobertura: conhecidos.length > 0 ? 0.45 : 0.1 })
  }
  if (itens.length === 0 && termosNegados.length > 0) {
    return saida({
      acao: 'remover',
      alvoTermo: termosNegados[0],
      termosNegados,
      confianca: 0.85,
      cobertura: 1,
    })
  }
  if (itens.length === 0) return saida({ confianca: 0.3 })
  if (pareceFraseComum(texto, lista)) return saida({ confianca: 0.35 })

  const cobertura = Math.min(1, lista.segmentosLidos / Math.max(totalDeSegmentos, 1))
  return saida({
    acao: itens.length === 1 && totalDeSegmentos === 1 ? 'adicionar' : 'montar_lista',
    itens,
    ...(termosNegados.length > 0 ? { termosNegados } : {}),
    confianca: cobertura >= 0.8 ? 0.9 : 0.65,
    cobertura,
  })
}

/** "arroz e gasolina": o arroz ainda precisa entrar, então a mensagem segue como lista. */
function temProdutoJunto(mensagem: string): boolean {
  return lerItensDaLista(mensagem).itens.some(
    ({ termo, textoOriginal = termo }) =>
      combustiveisDaMensagem(textoOriginal).length === 0 &&
      (temTermoConhecido(termo) || acharCanonico(termo) !== null),
  )
}

/**
 * "Oi Mavi, arroz 5kg e leite" é lista com saudação na frente, não um item "oi".
 * Null quando não há saudação ou quando a mensagem inteira é papo.
 */
export function restoDaSaudacao(mensagem: string): string | null {
  const comSaudacao = mensagem.match(
    /^\s*(oi|olá|ola|opa|eai|bom dia|boa tarde|boa noite|mavi)\b[\s,!:-]*(?:mavi\b[\s,!:-]*)?(.+)$/i,
  )
  // "oi, tudo bem? anota aí ...": a pergunta de papo no meio sai junto.
  const resto = comSaudacao?.[2]
    .replace(/^(tudo bem|tudo certo|como vai|como esta|como está|beleza)\?\s*/i, '')
    .trim()
  if (!resto || resto.length < 3 || conversaDaMensagem(normalizarTexto(resto))) return null
  return resto
}

export function parsearMensagemRegras(mensagem: string): SaidaParser {
  const texto = normalizarTexto(mensagem)
  if (!texto) return saida({ confianca: 0 })

  const conversa = conversaDaMensagem(texto)
  if (conversa) return saida({ acao: 'conversa', alvoTermo: conversa, confianca: 0.97, cobertura: 1 })

  const semSaudacao = restoDaSaudacao(mensagem)
  if (semSaudacao) return parsearMensagemRegras(semSaudacao)

  if (combustiveisDaMensagem(mensagem).length > 0 && !temProdutoJunto(mensagem)) {
    return saida({ acao: 'combustivel', confianca: 0.95, cobertura: 1 })
  }

  const faqId = faqDaMensagem(texto)
  if (faqId) return saida({ acao: 'faq', faqId, confianca: 0.95, cobertura: 1 })

  if (/\b(maiores diferencas|onde.*diferenca|economia.*hoje|mais barato hoje)\b/.test(texto)) {
    return saida({ acao: 'maiores_diferencas', confianca: 0.92, cobertura: 1 })
  }

  const direto = lerPergunta(mensagem, texto) ?? lerComando(mensagem, texto)
  if (direto) return direto

  if (
    /\b(previsao do tempo|redacao|piada|noticia|futebol|receita de|quem ganhou|capital d[ao]|traduza|escreva um poema)\b/.test(
      texto,
    )
  ) {
    return saida({ acao: 'fora_escopo', confianca: 0.95, cobertura: 1 })
  }
  return lerLista(mensagem, texto)
}
