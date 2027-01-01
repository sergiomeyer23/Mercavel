import { normalizarTexto, type BaseMavi } from './base'
import { lerNumero } from './medidas'
import type { AcaoPlano } from './plano-acoes'
import { acharMercados } from './total-no-mercado'
import { temTermoConhecido } from './vocabulario'

// Frases curtas que só fazem sentido com o que veio antes: "tira esse", "coloca mais
// dois", "e no Festval?".

const PEDIDO = '(?:(?:pode|poderia|por favor|quero|da pra|e|entao|agora)\\s+)*'
const REMOVER_VAGO = new RegExp(
  `^${PEDIDO}(?:tir(?:a|ar|e)|remov(?:e|er|a)|retir(?:a|ar|e)|exclu(?:i|ir|a)|apag(?:a|ar|ue)|risc(?:a|ar))\\s+(?:(?:ess|ist|est|aquel)[ea]|isso|isto|aquilo)(?: (?:item|ai))?(?: da (?:minha )?lista)?$`,
)
const SOMAR_NO_ULTIMO = new RegExp(
  `^${PEDIDO}(?:(?:coloc(?:a|ar)|coloque|adicion(?:a|ar|e)|poe|bot(?:a|ar|e)|acrescent(?:a|ar|e)|inclu(?:i|ir|a))\\s+)?mais\\s+(\\S+)(?: (?:un|unidades?|dess[ea]s?|del[ea]s?|ai|por favor))*$`,
)

export function lerReferenciaPura(mensagem: string): AcaoPlano | null {
  const texto = normalizarTexto(mensagem)
  if (REMOVER_VAGO.test(texto)) return { tipo: 'remover', referencia: { tipo: 'ultimo' } }
  const delta = lerNumero(texto.match(SOMAR_NO_ULTIMO)?.[1] ?? '')
  if (!delta) return null
  return { tipo: 'mudar_quantidade', referencia: { tipo: 'ultimo' }, delta }
}

const QUANTO_NO_MERCADO =
  /^\s*(?:e\s+)?(?:me\s+(?:diz|fala)\s+)?quanto\s+(?:fica|ficou|sai|d[aá]|deu|vou gastar)\s+(?:(?:tudo|isso|a lista)\s+)?n[oa]\s+(.+?)[\s?!.]*$/i
const E_NO_MERCADO = /^\s*e\s+(?:se for\s+)?n[oa]\s+(.+?)[\s?!.]*$/i
const NO_MERCADO = /^\s*n[oa]\s+(.+?)[\s?!.]*$/i
const NAO_E_MERCADO =
  /^(total|geral|final|fim|fundo|todo|cartao|pix|dinheiro|clube|lugar|caso|lista|minha|mes|semana|domingo|sabado|segunda|terca|quarta|quinta|sexta|dia|hora|proxim[oa])\b/
const PALAVRAS_DO_NOME = 4

function nomeDeMercado(trecho: string | undefined): string | null {
  const nome = trecho?.replace(/^(?:(?:super)?mercado|super)\s+/i, '').trim()
  if (!nome) return null
  const normalizado = normalizarTexto(nome)
  const curto = normalizado.split(' ').length <= PALAVRAS_DO_NOME
  return curto && !NAO_E_MERCADO.test(normalizado) && !temTermoConhecido(normalizado) ? nome : null
}

/** "no Barato?" solto só vale com mercado da base; "e no X?" vale também para dizer que não acompanha. */
export function lerTotalNoMercado(mensagem: string, base?: BaseMavi): AcaoPlano | null {
  const explicito = nomeDeMercado((mensagem.match(QUANTO_NO_MERCADO) ?? mensagem.match(E_NO_MERCADO))?.[1])
  if (explicito) return { tipo: 'total', mercadoNome: explicito }
  const solto = nomeDeMercado(mensagem.match(NO_MERCADO)?.[1])
  return solto && base && acharMercados(base, solto).length > 0 ? { tipo: 'total', mercadoNome: solto } : null
}
