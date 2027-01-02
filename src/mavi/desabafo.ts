import { tokensDe } from './base'

// Insulto e frustração: a pessoa está reclamando da conversa, não pedindo produto.
// Sem isto, "você é burra" era procurado no catálogo e oferecia queijo burrata.

export type SubtipoDeDesabafo = 'insulto' | 'frustracao'

const INSULTOS = new Set(
  (
    'burro burra burros burras idiota idiotas imbecil imbecis inutil inuteis estupido estupida otario otaria ' +
    'trouxa ridiculo ridicula incompetente incompetentes tapada tapado merda bosta porcaria porra caralho ' +
    'pqp vsf vtnc fdp foder fodase foda cu'
  ).split(' '),
)
const APOIO = new Set(
  (
    'voce voces vc vcs tu sua seu suas seus e eh es sao que ta esta muito mais bem um uma mavi nossa so mesmo ' +
    'mesma demais isso esse essa site assistente robo ia vai se tomar no cara tudo'
  ).split(' '),
)
/** "lixo" sozinho pode ser o saco de lixo: só é insulto apontado para alguém. */
const ALVO_DO_LIXO = /\b(?:que|voces?|vcs?|sua|seu|e|sao|isso|site)\b/

const VOCE = '(?:voces?|vcs?|tu|a mavi)'
const ENFASE = '(?: (?:nada|mesmo|direito|isso|nunca|pra nada|para nada|de nada))*'
const PADROES_DE_FRUSTRACAO = [
  /^(?:eu )?nao (?:entendi|entendo|(?:to|estou) entendendo)(?: mais)?(?: nada)?$/,
  new RegExp(
    `^(?:${VOCE} )?nao (?:me )?(?:entende|entendem|entendeu|(?:ta|esta) (?:me )?entendendo)` +
      `(?: (?:o que eu (?:digo|falo|falei|quero|pedi|disse)|o que (?:falo|digo|quero)))?${ENFASE}$`,
  ),
  new RegExp(
    `^(?:${VOCE} |isso |isso aqui |esse site |esse negocio )?nao (?:funciona|serve|presta|adianta|ajuda)${ENFASE}$`,
  ),
  /^(?:eu )?ja (?:te )?(?:falei|disse|pedi|expliquei)(?: isso)?(?: (?:mil|varias|duas|tres|\d+) vezes)?$/,
  /^que (?:raiva|saco|odio|chato|chatice|droga|irritante|decepcao|dificil|horror)$/,
  /^(?:desisto|cansei|droga|aff+|afe|ta tudo errado|esta tudo errado|pelo amor de deus)$/,
]

function ehInsulto(texto: string): boolean {
  const palavras = tokensDe(texto)
  const insulta = (palavra: string): boolean =>
    INSULTOS.has(palavra) || (/^lixos?$/.test(palavra) && ALVO_DO_LIXO.test(texto))
  return palavras.some(insulta) && palavras.every((palavra) => insulta(palavra) || APOIO.has(palavra))
}

/** Recebe texto já normalizado. Só a frase inteira conta: "você é burra, quero arroz" ainda é pedido. */
export function lerDesabafo(texto: string): SubtipoDeDesabafo | null {
  if (ehInsulto(texto)) return 'insulto'
  return PADROES_DE_FRUSTRACAO.some((padrao) => padrao.test(texto)) ? 'frustracao' : null
}
