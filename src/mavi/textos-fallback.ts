// Respostas de quando a Mavi não entendeu ou a pessoa se irritou. Cada uma muda
// conforme os não-entendidos seguidos: repetir a mesma frase é o que irrita.

const TEXTOS_DE_FALLBACK = {
  nao_entendi: [
    'Hmm, não entendi essa parte, mas estou aqui. Você quer montar uma lista, acrescentar um produto ou comparar os preços da lista que já tem?',
    'Ainda não peguei. Tenta só o nome do produto, tipo “arroz 5kg”, ou um comando curto, como “tira o café”.',
    'Continuo sem entender, e a falha é minha. Eu sei montar lista, tirar ou trocar item, comparar preços nos mercados de Cascavel e dizer o preço da gasolina. Qual desses te ajuda?',
  ],
  frustracao: [
    'Desculpa, eu me embolei. Me diz só o nome de um produto, tipo “leite”, que eu recomeço daí.',
    'Você tem razão, não estou ajudando. Vamos pelo simples: manda um item por mensagem que eu confirmo um de cada vez.',
    'Não estou dando conta pela conversa, desculpa. Dá para procurar os produtos direto na busca do site, e sua lista continua guardada aqui.',
  ],
  insulto: [
    'Poxa, desculpa se eu te deixei na mão. Me diz o produto ou o que saiu errado que eu tento consertar.',
    'Entendi, eu errei com você. Me conta em poucas palavras o que você precisa comprar.',
    'Tudo bem desabafar. Quando quiser continuar, me manda o nome de um produto; sua lista continua como estava.',
  ],
} as const

export type TipoDeFallback = keyof typeof TEXTOS_DE_FALLBACK

export const ehTipoDeFallback = (tipo: string | null): tipo is TipoDeFallback =>
  tipo !== null && Object.hasOwn(TEXTOS_DE_FALLBACK, tipo)

/** `seguidosAntes`: quantas mensagens em sequência ficaram sem entendimento antes desta. */
export function textoDeFallback(tipo: TipoDeFallback, seguidosAntes: number): string {
  const textos = TEXTOS_DE_FALLBACK[tipo]
  return textos[seguidosAntes % textos.length]
}
