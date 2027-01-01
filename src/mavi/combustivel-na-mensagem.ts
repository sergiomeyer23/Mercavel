import { normalizarTexto } from './base'

// Quais combustíveis a mensagem cita, com o nome que a ANP usa em postos.json.
// Combustível nunca é item de lista: aqui só se decide o que consultar.

const GASOLINA_COMUM = 'GASOLINA COMUM'
const ETANOL = 'ETANOL'
const DIESEL_S10 = 'DIESEL S10'

const CITADOS: [padrao: RegExp, combustiveis: string[]][] = [
  [/\bgasolina\b(?! aditivada)/, [GASOLINA_COMUM]],
  [/\bgasolina aditivada\b|\bgasolina\b.*\baditivada\b/, ['GASOLINA ADITIVADA']],
  [/\betanol\b|\balcool (?:combustivel|d[eo] posto|pr?o carro|para o carro)\b/, [ETANOL]],
  [/\bdiesel(?! s ?10\b)/, ['DIESEL COMUM']],
  [/\bdiesel\b/, [DIESEL_S10]],
  [/\b(?:glp|gas de cozinha|botija(?:o|oes)?)\b(?! de agua)/, ['GLP']],
  [/\bgnv\b/, ['GNV']],
]
const ALCOOL = /\balcool\b/
/** Sem dizer qual: responde os três que mais se abastece. */
const COMBUSTIVEL_EM_GERAL =
  /\bcombustive(?:l|is)\b|\babastecer (?:o |a |meu |minha )?(?:carro|moto|tanque|caminhao)\b|\bonde (?:eu )?abastec\w+|\bpostos?\b.*\b(?:barat[oa]s?|preco|abastec\w*|combustivel)\b|\b(?:barat[oa]s?|preco|qual|onde)\b.*\bpostos?\b/
/** "tira a gasolina" fala da lista, não do preço. */
const COMANDO_DE_TIRAR =
  /^(?:(?:pode|poderia|por favor|quero|queria|nao)\s+)*(?:tir(?:a|ar|e)|remov\w+|retir\w+|exclu\w+|apag\w+|risc\w+|troc\w+|troque|substitu\w+)\b/

export function combustiveisDaMensagem(mensagem: string): string[] {
  const texto = normalizarTexto(mensagem)
  if (COMANDO_DE_TIRAR.test(texto)) return []
  const citados = CITADOS.filter(([padrao]) => padrao.test(texto)).flatMap(([, combustiveis]) => combustiveis)
  // "álcool" sozinho é o de limpeza; ao lado de gasolina é o do posto.
  if (citados.length > 0 && !citados.includes(ETANOL) && ALCOOL.test(texto)) citados.push(ETANOL)
  if (citados.length > 0) return citados
  return COMBUSTIVEL_EM_GERAL.test(texto) ? [GASOLINA_COMUM, ETANOL, DIESEL_S10] : []
}
