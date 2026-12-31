import { normalizarTexto } from './base'
import type { FaqId, ItemParser, SaidaParser, UnidadeCompra } from './contratos'

// Parser determinístico da Fase 1. Ele resolve lista separável, comando simples,
// FAQ e pedidos diretos. Prosa bagunçada volta como nao_entendi com cobertura
// baixa: na Fase 3 esse é o ponto onde o LLM entra, sem mudar o contrato.

const NUMEROS: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
}

const TERMOS_CONHECIDOS = [
  'arroz',
  'feijao',
  'cafe',
  'leite',
  'cerveja',
  'refrigerante',
  'carvao',
  'picanha',
  'carne',
  'frango',
  'ovos',
  'fralda',
  'detergente',
  'papel higienico',
  'acucar',
  'oleo',
  'macarrao',
  'queijo',
  'presunto',
  'manteiga',
  'pao',
  'banana',
  'tomate',
  'cebola',
  'batata',
  'sabao',
  'amaciante',
  'shampoo',
  'sabonete',
  'racao',
  'biscoito',
  'bolacha',
  'chocolate',
  'agua mineral',
]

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

function faqDaMensagem(texto: string): FaqId | null {
  if (/\b(como funciona|o que voce faz|para que serve)\b/.test(texto)) return 'como_funciona'
  if (/\b(de onde vem|fonte|origem).*(preco|precos)\b/.test(texto)) return 'fonte_precos'
  if (/\b(quando|data).*(coleta|coletado|atualizado)\b/.test(texto)) return 'data_coleta'
  if (/\b(quais|que) mercados\b/.test(texto)) return 'mercados'
  if (/\bclube\b/.test(texto) && /\b(preco|total|vale|entra)\b/.test(texto)) return 'clube'
  if (/\b(entrega|delivery|entregam)\b/.test(texto)) return 'entrega'
  if (/\b(privacidade|dados pessoais|meus dados)\b/.test(texto)) return 'privacidade'
  if (/\b(cadastro|conta|precisa cadastrar|e gratis|gratuito)\b/.test(texto)) return 'cadastro'
  return null
}

// Conversa comum não é produto. Sem esta camada, "oi mavi" e "fala comigo"
// viravam itens não encontrados na lista e a resposta repetia o total.
function conversaDaMensagem(texto: string): string | null {
  const limpo = texto
    .replace(/\bmavi\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (/^(oi|ola|opa|eai|hey|salve|alo|bom dia|boa tarde|boa noite)( tudo bem| tudo certo)?$/.test(limpo)) {
    return 'saudacao'
  }
  if (/^(tudo bem|tudo certo|como voce esta|como vai|como esta|beleza)$/.test(limpo)) return 'como_esta'
  if (/^(obrigado|obrigada|brigado|brigada|valeu|muito obrigado|muito obrigada)$/.test(limpo))
    return 'obrigado'
  if (/^(tchau|ate mais|ate logo|fui|falou)$/.test(limpo)) return 'tchau'
  if (
    /^(quem e voce|qual seu nome|como voce se chama|voce e um robo|voce e uma ia|voce e real)$/.test(limpo)
  ) {
    return 'quem_e_voce'
  }
  if (/^(ajuda|me ajuda|socorro|o que posso pedir|como te uso|como uso voce)$/.test(limpo)) return 'ajuda'
  if (
    /^(fala comigo|conversa comigo|me conta|estou aqui|voce esta ai|ta ai|cade voce|teste|testando|oi de novo)$/.test(
      limpo,
    )
  ) {
    return 'conversa'
  }
  if (
    /^(voce e linda|voce e legal|voce e fofa|gostei|parabens|muito bom|muito boa|adorei|show)$/.test(limpo)
  ) {
    return 'elogio'
  }
  if (/^(ok|beleza|entendi|certo|pode deixar|sim|nao|aham|uhum)$/.test(limpo)) return 'confirmacao'

  // Interação mais ampla: a pessoa conversa, a Mavi responde como gente e
  // traz de volta para a lista sem transformar papo em produto.
  const nome = limpo.match(/^meu nome e ([a-z]+)$/)
  if (nome) return `nome:${nome[1]}`
  if (/\b(o que tem|o que esta|quantos itens|como esta) (na |a )?minha lista\b/.test(limpo))
    return 'minha_lista'
  if (/^(limpa|apaga|esvazia|zera)( a| minha)? lista$/.test(limpo) || /^apaga tudo$/.test(limpo)) {
    return 'limpar_lista'
  }
  if (/\b(conta|me conta) (uma )?piada\b/.test(limpo)) return 'piada'
  if (
    /\b(qual sua idade|quantos anos voce tem|onde voce mora|voce gosta de mim|voce e inteligente)\b/.test(
      limpo,
    )
  ) {
    return 'sobre_mavi'
  }
  if (/^(kkk+|haha+|rsrs+|que legal|muito legal|engracado)$/.test(limpo)) return 'risada'
  const temProduto = TERMOS_CONHECIDOS.some((termo) => new RegExp(`\\b${termo}\\b`).test(limpo))
  if (!temProduto) {
    if (/\b(estou|to|tou) (bem|otimo|otima|feliz|animado|animada)\b/.test(limpo)) return 'sentimento_bem'
    if (
      /\b(estou|to|tou) (mal|cansado|cansada|triste|estressado|estressada|com pressa|correndo)\b/.test(limpo)
    ) {
      return 'sentimento_mal'
    }
    if (/\b(estou|to|tou) com fome\b/.test(limpo)) return 'fome'
    if (/\b(quero|preciso|vou) economizar\b/.test(limpo) || /\b(economizar|economia)\b/.test(limpo)) {
      return 'economizar'
    }
    if (/\b(ta|esta|ficou) (muito )?caro\b/.test(limpo) || /^caro$/.test(limpo)) return 'caro'
    if (/\b(nao sei|sei la|to em duvida|estou em duvida)\b/.test(limpo)) return 'nao_sei'
    if (/\b(o que voce sugere|me sugere|me indica|me ajuda a escolher|o que compro)\b/.test(limpo)) {
      return 'sugestao'
    }
    if (/\b(nao gostei|ficou ruim|ta ruim|esta ruim|nao esta legal|nao ficou bom)\b/.test(limpo)) {
      return 'reclamacao'
    }
    if (/\b(adiciona|coloca|poe) (isso|esse|essa|ai)\b/.test(limpo)) return 'adiciona_isso'
  }
  return null
}

function limparTermo(termo: string): string {
  return termo
    .replace(/^(de|da|do|das|dos)\s+/, '')
    .replace(
      /\b(por favor|pra mim|para mim|quero|preciso de|preciso|pega|coloca|adiciona|compra|comprar)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim()
}

function restricoesDoSegmento(texto: string): string[] {
  const restricoes = new Set<string>()
  if (/\b(sem|zero) lactose\b/.test(texto)) restricoes.add('sem_lactose')
  if (/\bsemi ?desnatado\b/.test(texto)) restricoes.add('semidesnatado')
  else if (/\bdesnatado\b/.test(texto)) restricoes.add('desnatado')
  if (/\bintegral\b/.test(texto)) restricoes.add('integral')
  if (/\bsoluvel\b/.test(texto)) restricoes.add('soluvel')
  if (/\bnao (seja )?parboilizado\b/.test(texto) || /\bsem parboilizado\b/.test(texto)) {
    restricoes.add('nao_parboilizado')
  } else if (/\bparboilizado\b/.test(texto)) restricoes.add('parboilizado')
  if (/\b(sem|zero) acucar\b/.test(texto)) restricoes.add('sem_acucar')
  if (/\b(sem|zero) alcool\b/.test(texto)) restricoes.add('sem_alcool')
  if (/\bcaipira\b/.test(texto)) restricoes.add('caipira')
  if (/\bfatiado\b/.test(texto)) restricoes.add('fatiado')
  return [...restricoes]
}

function parseItem(segmentoOriginal: string): ItemParser | null {
  // protege a vírgula decimal ("1,5 kg") da normalização que apaga pontuação
  let texto = normalizarTexto(segmentoOriginal.replace(/(\d),(\d)/g, '$1v$2')).replace(/(\d)v(\d)/g, '$1.$2')
  if (!texto) return null
  texto = texto.replace(/^(e|tambem|mais)\s+/, '')

  let quantidadeCompra = 1
  let unidadeCompra: UnidadeCompra = 'un'
  let tamanhoEmbalagem: ItemParser['tamanhoEmbalagem'] = null
  let marca: string | null = null

  // Verbo e cortesia no começo não são produto. Sem tirar antes, a quantidade
  // se perdia: "preciso de 2 leites" virava o termo "2 leites" com qtd 1.
  let mudou = true
  while (mudou) {
    const antes = texto
    texto = texto
      .replace(
        /^(por favor|pra mim|para mim|quero|preciso de|preciso|pega|pegar|coloca|adiciona|compra|comprar|o|a|os|as)\s+/,
        '',
      )
      .trim()
    mudou = texto !== antes
  }

  // "da marca pilão 500g": o tamanho no fim não faz parte do nome da marca.
  const marcaExplicita = texto.match(
    /\bda marca\s+([a-z0-9 ]+?)(?:\s+(\d+(?:[.,]\d+)?)\s*(kg|g|ml|litros?|l|un))?\s*$/,
  )
  if (marcaExplicita) {
    marca = marcaExplicita[1].trim()
    if (marcaExplicita[2]) {
      tamanhoEmbalagem = {
        valor: Number(marcaExplicita[2].replace(',', '.')),
        unidade: (marcaExplicita[3].startsWith('litro') ? 'l' : marcaExplicita[3]) as NonNullable<
          ItemParser['tamanhoEmbalagem']
        >['unidade'],
      }
    }
    texto = texto.replace(marcaExplicita[0], ' ').trim()
  }

  // Volume total no começo ("2 litros de leite", "500 ml de suco") é tamanho
  // de embalagem, não termo: sem isso o termo virava "litros de leite".
  const volume = texto.match(/^(\d+(?:[.,]\d+)?)\s*(litros?|l|ml)\s+(?:de\s+)?(.+)$/)
  if (volume) {
    tamanhoEmbalagem = {
      valor: Number(volume[1].replace(',', '.')),
      unidade: volume[2] === 'ml' ? 'ml' : 'l',
    }
    texto = volume[3]
  }

  // "meio quilo de queijo", "meia dúzia de ovos", "dúzia de ovos"
  const meioQuilo = texto.match(/^meio\s+(quilo|kg)\s+(?:de\s+)?(.+)$/)
  const meiaDuzia = texto.match(/^meia\s+duzia\s+(?:de\s+)?(.+)$/)
  const duziaSolta = texto.match(/^duzias?\s+(?:de\s+)?(.+)$/)
  if (meioQuilo) {
    quantidadeCompra = 0.5
    unidadeCompra = 'kg'
    texto = meioQuilo[2]
  } else if (meiaDuzia) {
    quantidadeCompra = 0.5
    unidadeCompra = 'duzia'
    texto = meiaDuzia[1]
  } else if (duziaSolta) {
    quantidadeCompra = 1
    unidadeCompra = 'duzia'
    texto = duziaSolta[1]
  }

  // "3x leite": quantidade multiplicada no começo
  const vezes = texto.match(/^(\d+)\s*x\s+(.+)$/)
  if (vezes) {
    quantidadeCompra = Number(vezes[1])
    texto = vezes[2]
  }

  // Coletivo sem número: "fardo de cerveja", "caixa de leite"
  const coletivo = texto.match(/^(bandejas?|fardos?|caixas?|pacotes?)\s+(?:de\s+)?(.+)$/)
  if (coletivo) {
    quantidadeCompra = 1
    unidadeCompra = coletivo[1].startsWith('bandeja')
      ? 'bandeja'
      : coletivo[1].startsWith('fardo')
        ? 'fardo'
        : coletivo[1].startsWith('caixa')
          ? 'caixa'
          : 'pacote'
    texto = coletivo[2]
  }

  // peso/volume comprado: "1,5 kg de picanha", "2 l de leite"
  const peso = texto.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml)\s+(?:de\s+)?(.+)$/)
  const ehCarneOuPeso =
    peso && /\b(picanha|carne|frango|banana|tomate|cebola|batata|queijo|presunto)\b/.test(peso[3])
  if (peso && ehCarneOuPeso) {
    const ehCorte = /\b(picanha|carne|frango)\b/.test(peso[3])
    const valorPeso = Number(peso[1].replace(',', '.'))
    if (!ehCorte && peso[2] === 'g' && valorPeso < 1000 && !tamanhoEmbalagem) {
      // "500g de queijo" é embalagem de 500 g, não quantidade 500: sem isso o
      // total multiplicava o preço do pacote pela gramatura.
      tamanhoEmbalagem = { valor: valorPeso, unidade: 'g' }
      texto = peso[3]
    } else {
      quantidadeCompra = valorPeso
      unidadeCompra = peso[2] as UnidadeCompra
      texto = peso[3]
    }
  } else {
    // quantidade no começo: "2 leites", "duas cervejas", "3 pacotes de café"
    const inicio = texto.match(
      /^(\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)\s+(duzias?|bandejas?|fardos?|caixas?|pacotes?|unidades?)?\s*(?:de\s+)?(.+)$/,
    )
    if (inicio) {
      quantidadeCompra = NUMEROS[inicio[1]] ?? Number(inicio[1].replace(',', '.'))
      const unidade = inicio[2] ?? ''
      if (unidade.startsWith('duzia')) unidadeCompra = 'duzia'
      else if (unidade.startsWith('bandeja')) unidadeCompra = 'bandeja'
      else if (unidade.startsWith('fardo')) unidadeCompra = 'fardo'
      else if (unidade.startsWith('caixa')) unidadeCompra = 'caixa'
      else if (unidade.startsWith('pacote')) unidadeCompra = 'pacote'
      texto = inicio[3]
    } else if (/\b(uma|um)\s+duzia\b/.test(texto)) {
      unidadeCompra = 'duzia'
      texto = texto.replace(/\b(uma|um)\s+duzia\s+(de\s+)?/, '')
    } else if (/\bbandeja\b/.test(texto)) {
      unidadeCompra = 'bandeja'
    }
  }

  // tamanho da embalagem: "arroz 5kg", "café 500 g", "ovos 30un", "refri 2 litros"
  const tamanho = texto.match(/(?<![\w,.])(\d+(?:[.,]\d+)?)\s*(kg|g|ml|litros?|l|un)\b/)
  if (tamanho && unidadeCompra !== 'kg' && !tamanhoEmbalagem) {
    tamanhoEmbalagem = {
      valor: Number(tamanho[1].replace(',', '.')),
      unidade: (tamanho[2].startsWith('litro') ? 'l' : tamanho[2]) as NonNullable<
        ItemParser['tamanhoEmbalagem']
      >['unidade'],
    }
    texto = texto.replace(tamanho[0], ' ')
  }

  // quantidade no fim: "leite x2"
  const fim = texto.match(/\bx\s*(\d+)$/)
  if (fim) {
    quantidadeCompra = Number(fim[1])
    texto = texto.replace(fim[0], ' ')
  }

  const termo = limparTermo(texto)
  if (!termo || termo.length < 2) return null
  // O teto de 99 é para item contável. Peso e volume têm outra escala:
  // aplicar 99 em grama transformava "600g de presunto" em 99 g.
  const teto =
    unidadeCompra === 'g' || unidadeCompra === 'ml'
      ? 100_000
      : unidadeCompra === 'kg' || unidadeCompra === 'l'
        ? 1_000
        : 99
  return {
    termo,
    textoOriginal: segmentoOriginal.trim(),
    quantidadeCompra: Math.min(Math.max(quantidadeCompra, 0.01), teto),
    unidadeCompra,
    marca,
    tamanhoEmbalagem,
    restricoes: restricoesDoSegmento(normalizarTexto(segmentoOriginal)),
    confianca: 0.92,
  }
}

function segmentosDaLista(mensagem: string): string[] {
  return mensagem
    .replace(/(\d),(\d)/g, '$1v$2')
    .split(/[\n;,]+/)
    .flatMap((parte) => parte.split(/\s+e\s+/i))
    .map((parte) =>
      parte
        .replace(/^[-•*]\s*/, '')
        .replace(/^\d+[.)]\s+/, '')
        .replace(/(\d)v(\d)/g, '$1,$2')
        .trim(),
    )
    .filter(Boolean)
}

function itensConhecidosNaProsa(texto: string): ItemParser[] {
  const itens: ItemParser[] = []
  for (const termo of TERMOS_CONHECIDOS) {
    if (new RegExp(`\\b${termo}\\b`).test(texto)) {
      itens.push({
        termo,
        quantidadeCompra: 1,
        unidadeCompra: 'un',
        marca: null,
        tamanhoEmbalagem: null,
        restricoes: restricoesDoSegmento(texto),
        confianca: 0.55,
      })
    }
  }
  return itens.slice(0, 30)
}

export function parsearMensagemRegras(mensagem: string): SaidaParser {
  const texto = normalizarTexto(mensagem)
  if (!texto) return saida({ confianca: 0, cobertura: 0 })

  const conversa = conversaDaMensagem(texto)
  if (conversa) return saida({ acao: 'conversa', alvoTermo: conversa, confianca: 0.97, cobertura: 1 })

  // "Oi Mavi, arroz 5kg e leite" é lista com saudação na frente, não um item "oi".
  const comSaudacao = mensagem.match(
    /^\s*(oi|olá|ola|opa|eai|bom dia|boa tarde|boa noite|mavi)\b[\s,!:-]*(?:mavi\b[\s,!:-]*)?(.+)$/i,
  )
  if (
    comSaudacao &&
    comSaudacao[2].trim().length >= 3 &&
    !conversaDaMensagem(normalizarTexto(comSaudacao[2]))
  ) {
    return parsearMensagemRegras(comSaudacao[2])
  }

  const faqId = faqDaMensagem(texto)
  if (faqId) return saida({ acao: 'faq', faqId, confianca: 0.95, cobertura: 1 })

  if (/\b(maiores diferencas|onde.*diferenca|economia.*hoje|mais barato hoje)\b/.test(texto)) {
    return saida({ acao: 'maiores_diferencas', confianca: 0.92, cobertura: 1 })
  }

  if (
    /\b(comparar|compara|total|qual mercado|onde sai mais barato|fecha a conta|preco|quanto custa)\b/.test(
      texto,
    ) &&
    !/[;,]/.test(mensagem)
  ) {
    // "comparar minha lista" é a lista inteira, não um produto chamado lista
    if (/\b(minha lista|a lista|lista|cesta|total)\b/.test(texto)) {
      return saida({ acao: 'comparar_total', confianca: 0.94, cobertura: 1 })
    }
    const item = parseItem(
      texto.replace(
        /\b(qual o|qual a|qual e|me diz|me fala|comparar|compara|preco do|preco da|preco de|quanto custa)\b/g,
        ' ',
      ),
    )
    if (/\b(total|lista|cesta|qual mercado|onde sai mais barato)\b/.test(texto) && !item?.termo) {
      return saida({ acao: 'comparar_total', confianca: 0.9, cobertura: 1 })
    }
    if (item && /\b(comparar|quanto custa|preco)\b/.test(texto)) {
      return saida({ acao: 'comparar_produto', itens: [item], confianca: 0.88, cobertura: 0.9 })
    }
    return saida({ acao: 'comparar_total', confianca: 0.88, cobertura: 1 })
  }

  const remover = texto.match(
    /^(?:pode\s+|por favor[,\s]+|da pra\s+)?(tira|tirar|remove|remover|retira|retirar|exclui|excluir|apaga|apagar)\s+(o|a|os|as)?\s*(.+)$/,
  )
  if (remover) {
    const alvo = limparTermo(remover[3])
    if (['aquele', 'aquela', 'isso', 'esse', 'essa', 'o outro', 'a outra'].includes(alvo)) {
      return saida({ acao: 'remover', alvoTermo: alvo, confianca: 0.35, cobertura: 0.5 })
    }
    return saida({ acao: 'remover', alvoTermo: alvo, confianca: 0.92, cobertura: 1 })
  }

  const maisUm = texto.match(/^(coloca|adiciona|poe)\s+mais\s+(um|uma|\d+)\s+(.+)$/)
  if (maisUm) {
    const item = parseItem(`${maisUm[2]} ${maisUm[3]}`)
    return saida({
      acao: 'adicionar',
      itens: item ? [item] : [],
      alvoTermo: item?.termo ?? limparTermo(maisUm[3]),
      confianca: 0.9,
      cobertura: 1,
    })
  }

  const mudarQtd = texto.match(/^(muda|altera|coloca|deixa)\s+(o|a)?\s*(.+?)\s+para\s+(\d+(?:[.,]\d+)?)$/)
  if (mudarQtd) {
    return saida({
      acao: 'mudar_quantidade',
      alvoTermo: limparTermo(mudarQtd[3]),
      novaQuantidade: Number(mudarQtd[4].replace(',', '.')),
      confianca: 0.9,
      cobertura: 1,
    })
  }

  const trocar = texto.match(/^troca\s+(o|a)?\s*(.+?)\s+(pelo|pela|por)\s+(.+)$/)
  if (trocar) {
    const item = parseItem(trocar[4])
    // "troca o leite por integral": o destino é um atributo do item atual,
    // não um produto chamado "integral" (que resolvia para iogurte).
    if (item) {
      const ATRIBUTOS_TROCA = new Set([
        'integral',
        'desnatado',
        'semidesnatado',
        'semi',
        'soluvel',
        'parboilizado',
        'light',
        'diet',
        'zero',
        'sem',
        'lactose',
        'acucar',
        'alcool',
        'caipira',
        'organico',
        'em',
        'po',
      ])
      const resto = item.termo.split(' ').filter((palavra) => !ATRIBUTOS_TROCA.has(palavra))
      if (resto.length === 0) item.termo = `${limparTermo(trocar[2])} ${item.termo}`
    }
    return saida({
      acao: 'trocar',
      alvoTermo: limparTermo(trocar[2]),
      itens: item ? [item] : [],
      confianca: 0.88,
      cobertura: 1,
    })
  }

  if (
    /\b(previsao do tempo|redacao|piada|noticia|futebol|receita de|quem ganhou|capital d[ao]|traduza|escreva um poema)\b/.test(
      texto,
    )
  ) {
    return saida({ acao: 'fora_escopo', confianca: 0.95, cobertura: 1 })
  }

  const ehProsa =
    mensagem.length > 180 ||
    /\b(churrasco|festa|aniversario|pessoas|semana|mes inteiro|compra do mes|vou fazer|preciso montar|sem alcool pra|minha mae|meu pai)\b/.test(
      texto,
    )
  const segmentos = segmentosDaLista(mensagem)
  const itens = segmentos
    .map(parseItem)
    .filter((i): i is ItemParser => Boolean(i))
    .slice(0, 30)

  const primeiroSegmento = normalizarTexto(segmentos[0] ?? '')
  const contextoNaFrente = /\b(vou fazer|churrasco|pessoas|aniversario|festa)\b/.test(primeiroSegmento)
  if (ehProsa && (segmentos.length <= 2 || contextoNaFrente)) {
    const conhecidos = itensConhecidosNaProsa(texto)
    return saida({
      acao: 'nao_entendi',
      itens: conhecidos,
      confianca: 0.45,
      cobertura: conhecidos.length > 0 ? 0.45 : 0.1,
    })
  }

  // Frase comum longa sem produto conhecido não entra na lista como item
  // fantasma. Produto desconhecido curto ("quinoa") continua pendente visível.
  const temProdutoConhecido = TERMOS_CONHECIDOS.some((termo) => new RegExp(`\\b${termo}\\b`).test(texto))
  const pareceFraseComum =
    segmentos.length === 1 &&
    texto.split(' ').length > 3 &&
    !temProdutoConhecido &&
    itens.every((item) => !item.tamanhoEmbalagem && !item.marca && item.restricoes.length === 0) &&
    /\b(eu|voce|meu|minha|isso|esta|estou|quero|vou|foi|era|muito|porque|quando|onde|como|qual|quem)\b/.test(
      texto,
    )
  if (pareceFraseComum) return saida({ acao: 'nao_entendi', confianca: 0.35, cobertura: 0 })

  if (itens.length === 0) return saida({ acao: 'nao_entendi', confianca: 0.3, cobertura: 0 })
  const cobertura = Math.min(1, itens.length / Math.max(segmentos.length, 1))
  return saida({
    acao: itens.length === 1 && segmentos.length === 1 ? 'adicionar' : 'montar_lista',
    itens,
    confianca: cobertura >= 0.8 ? 0.9 : 0.65,
    cobertura,
  })
}
