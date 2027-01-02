import { tokensDe } from './base'
import { singularizar } from './singularizar'

// Droga e arma não são erro de digitação de produto nenhum. Sem esta lista, a
// correção de grafia procurava o parecido: "cocaina" entrou na lista como cocada.

const TERMOS_FORA_DO_MERCADO = new Set(
  (
    'cocaina maconha heroina crack ecstasy lsd drogas ' +
    'arma revolver pistola espingarda fuzil metralhadora municao granada'
  ).split(' '),
)

/** O que pode acompanhar o termo sem virar outro assunto: "pistola de cola" não é arma. */
const APOIO = new Set(
  (
    'eu quero queria preciso coloca adiciona bota poe compra comprar compro vende vendem tem onde acho quanto ' +
    'custa ta esta preco voce voces vc vcs me ve um uma uns umas o a os as de da do na lista minha por favor fogo'
  ).split(' '),
)

export const ehPalavraForaDoMercado = (palavra: string): boolean =>
  TERMOS_FORA_DO_MERCADO.has(palavra) || TERMOS_FORA_DO_MERCADO.has(singularizar(palavra))

/** A mensagem inteira pede algo que supermercado não vende. */
export function pedeForaDoMercado(mensagem: string): boolean {
  const palavras = tokensDe(mensagem)
  return (
    palavras.some(ehPalavraForaDoMercado) &&
    palavras.every((p) => ehPalavraForaDoMercado(p) || APOIO.has(p) || /^\d+(g|kg)?$/.test(p))
  )
}
