import type { FaqId } from './contratos'
import { temTermoConhecido } from './vocabulario'

// FAQ e conversa comum: o que a pessoa diz que não é produto nem comando.

export function faqDaMensagem(texto: string): FaqId | null {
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
export function conversaDaMensagem(texto: string): string | null {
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
  // A normalização já trocou a vírgula por espaço: "tchau, até mais" chega emendado.
  if (/^(?:(?:tchau|ate mais|ate logo|fui|falou)(?: |$))+$/.test(limpo)) return 'tchau'
  if (/^(?:valeu|obrigad[oa]|boa noite|bom dia|boa tarde) (?:tchau|ate mais|ate logo|fui|falou)$/.test(limpo)) {
    return 'tchau'
  }
  if (/^(?:mas )?nao (?:era|foi) (?:bem )?iss?o(?: que eu (?:queria|quero|pedi|falei))?$/.test(limpo)) {
    return 'correcao_vaga'
  }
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
    /^(voce e linda|voce e legal|voce e fofa|gostei|parabens|muito bom|muito boa|adorei|show|perfeito|otimo|maravilha|excelente)$/.test(
      limpo,
    )
  ) {
    return 'elogio'
  }
  if (/^(ok|beleza|entendi|certo|pode deixar|sim|nao|aham|uhum)$/.test(limpo)) return 'confirmacao'

  // Interação mais ampla: a pessoa conversa, a Mavi responde como gente e
  // traz de volta para a lista sem transformar papo em produto.
  const nome = limpo.match(/^meu nome e ([a-z]+(?: [a-z]+){0,5})$/)?.[1]
  // "meu nome é Ana e quero arroz" é pedido, não nome comprido.
  if (nome && !temTermoConhecido(nome) && !/\b(quero|preciso|coloca|adiciona|bota|tira)\b/.test(nome)) {
    return `nome:${nome}`
  }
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
  return temTermoConhecido(limpo) ? null : sentimentoOuPedidoVago(limpo)
}

function sentimentoOuPedidoVago(limpo: string): string | null {
  if (/\b(estou|to|tou) (bem|otimo|otima|feliz|animado|animada)\b/.test(limpo)) return 'sentimento_bem'
  if (
    /\b(estou|to|tou) (mal|cansado|cansada|triste|estressado|estressada|com pressa|correndo)\b/.test(limpo)
  ) {
    return 'sentimento_mal'
  }
  if (/\b(estou|to|tou) com fome\b/.test(limpo)) return 'fome'
  if (/\b(economizar|economia)\b/.test(limpo)) return 'economizar'
  if (/\b(ta|esta|ficou) (muito )?caro\b/.test(limpo) || /^caro$/.test(limpo)) return 'caro'
  if (/\b(nao sei|sei la|to em duvida|estou em duvida)\b/.test(limpo)) return 'nao_sei'
  if (/\b(o que voce sugere|me sugere|me indica|me ajuda a escolher|o que compro)\b/.test(limpo)) {
    return 'sugestao'
  }
  if (/\b(nao gostei|ficou ruim|ta ruim|esta ruim|nao esta legal|nao ficou bom)\b/.test(limpo)) {
    return 'reclamacao'
  }
  if (/\b(adiciona|coloca|poe) (isso|esse|essa|ai)$/.test(limpo)) return 'adiciona_isso'
  return null
}
