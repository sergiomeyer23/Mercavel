import { normalizarTexto } from './base'
import { contextoDoEstado } from './contexto'
import type { EstadoMavi, ItemParser } from './contratos'
import { lerItensDaLista } from './item-parser'
import { lerNumero } from './medidas'
import type { AcaoPlano, EstiloOcasiao, OcasiaoId, PlanoDeAcoes } from './plano-acoes'

// Compra por ocasião e por valor: a frase nova, a resposta à pergunta que a Mavi
// deixou em aberto e o orçamento com itens.

const PADROES_DE_OCASIAO: [OcasiaoId, RegExp][] = [
  ['churrasco', /\b(?:churrasco|churras)\b/],
  ['cafe_da_manha', /\bcafe da manha\b/],
  ['festa', /\b(?:festa(?: de aniversario)?|aniversario)\b/],
  ['semana', /\b(?:compras? da semana|compras? pra semana)\b/],
]
const PESSOAS = /\b(?:para|pra|pro|com)\s+(?:umas?\s+|uns\s+)?(\S+)\s+(?:pessoas?|convidad[oa]s|amig[oa]s)\b/
const ECONOMICA = /\b(?:economic[ao]|simples|barat(?:a|o|inha|inho)|em conta)\b/
const CAPRICHADA = /\b(?:caprichad[ao]|caprichar|capricha)\b/

/** O que pode sobrar na frase sem ser produto. Sobrou outra palavra, a pessoa pediu item. */
const PALAVRAS_DE_APOIO = new Set(
  (
    'a o as os um uma de do da em no na e pra para pro com por favor que se eu me mim voce vc mavi aqui ai la ' +
    'quero queria quer vou vamos fazer faz faca monta monte montar organizar preparar preciso gostaria pode ' +
    'poderia ajuda ajudar ajude sugere sugira sugerir sugestao sugestoes indica ideia ideias comprar compra ' +
    'compras lista coisa coisas item itens tudo mais bem meu minha nosso nossa casa familia hoje amanha sabado ' +
    'domingo fim semana noite tarde oi ola'
  ).split(' '),
)

function estiloDe(texto: string): EstiloOcasiao | null {
  if (ECONOMICA.test(texto)) return 'economica'
  return CAPRICHADA.test(texto) ? 'caprichada' : null
}

export function lerOcasiaoNova(mensagem: string): AcaoPlano | null {
  const texto = normalizarTexto(mensagem)
  const achada = PADROES_DE_OCASIAO.find(([, padrao]) => padrao.test(texto))
  if (!achada) return null
  const [ocasiao, padrao] = achada
  const quantas = texto.match(PESSOAS)
  const pessoas = quantas ? lerNumero(quantas[1]) : null
  if (quantas && (!pessoas || !Number.isInteger(pessoas) || pessoas > 999)) return null
  const resto = [padrao, PESSOAS, ECONOMICA, CAPRICHADA]
    .reduce((atual, trecho) => atual.replace(trecho, ' '), texto)
    .split(' ')
    .filter((palavra) => palavra && !PALAVRAS_DE_APOIO.has(palavra))
  // "carvão para churrasco" e "festa com banana" são pedido de produto.
  if (resto.length > 0) return null
  const estilo = estiloDe(texto)
  return { tipo: 'ocasiao', ocasiao, pessoas, ...(estilo ? { estilo } : {}) }
}

const RESPOSTA_DE_ESTILO =
  /^(?:(?:pode ser|quero|prefiro|melhor|vai de|a|uma|mais|bem|lista|e)\s+)*(?:economic[ao]|simples|barat(?:a|o|inha|inho)|em conta|caprichad[ao]|caprichar|capricha)(?: (?:nas carnes|mesmo|por favor))*$/
const CONFIRMACAO =
  /^(?:(?:sim|pode|pode montar|pode ser|pode sim|monta|monte|monta ai|monta pra mim|isso|isso mesmo|isso ai|fechado|bora|quero|quero sim|claro|ok|beleza)(?: |$)){1,3}$/
const RECUSA = /^(?:nao|nao quero|nao precisa|nao obrigad[oa]|deixa|deixa pra la|esquece|melhor nao)$/

/** Resposta à pergunta de estilo ou ao "quer que eu monte?". Outra coisa volta null e a pendência fica. */
export function lerRespostaPendente(mensagem: string, estado: EstadoMavi): PlanoDeAcoes | null {
  const { ocasiaoPendente, propostaPendente } = contextoDoEstado(estado)
  if (!ocasiaoPendente && !propostaPendente) return null
  const texto = normalizarTexto(mensagem)
  if (ocasiaoPendente && RESPOSTA_DE_ESTILO.test(texto)) {
    const estilo = estiloDe(texto)
    if (estilo) return [{ tipo: 'ocasiao', ...ocasiaoPendente, estilo }]
  }
  if (RECUSA.test(texto)) return [{ tipo: 'papo', subtipo: 'recusa_proposta' }]
  if (!CONFIRMACAO.test(texto)) return null
  if (propostaPendente) return [{ tipo: 'adicionar', itens: propostaPendente.itens }]
  // "sim" para "econômica ou caprichada?" não escolheu nenhuma: pergunta de novo.
  return ocasiaoPendente ? [{ tipo: 'ocasiao', ...ocasiaoPendente }] : null
}

const NUMERO = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?`
const INTENCAO_DE_GASTO = String.raw`(?:tenho|com|at[eé]|no m[aá]ximo|gastar|or[cç]amento(?: de| é)?|limite(?: de)?|teto(?: de)?)\s+(?:(?:s[oó]|apenas|at[eé])\s+)?`
const COM_CIFRAO = new RegExp(String.raw`(?:^\s*|\b${INTENCAO_DE_GASTO})r\$\s*${NUMERO}`, 'i')
const COM_REAIS = new RegExp(String.raw`(?:^\s*|\b${INTENCAO_DE_GASTO})${NUMERO}\s*(?:reais|real|contos?|pilas?)\b`, 'i')
const PERGUNTA = /\b(?:quanto|qual|quais|custa|custam|preco|tem|vendem?)\b/
const APOIO_ANTES_DOS_ITENS =
  /^(?:[\s,.:;-]+|(?:monta|monte|montar|faz|fa[cç]a|fazer|quero|preciso|uma?|a|lista|compras?|para|pra|comprar|por|de|com|e|reais)(?=[\s,.:;-]))+/i

/** "R$ 1.200,50" em centavos. */
const emCentavos = (inteiro: string, decimal = ''): number =>
  Number(inteiro.replace(/\./g, '')) * 100 + Number(decimal.padEnd(2, '0'))

function itensDoOrcamento(resto: string): ItemParser[] {
  const depoisDosDoisPontos = resto.split(':').slice(1).join(':').trim()
  const { itens, termosNegados } = lerItensDaLista(
    depoisDosDoisPontos || ` ${resto}`.replace(APOIO_ANTES_DOS_ITENS, ''),
  )
  return termosNegados.length > 0 ? [] : itens
}

export function lerOrcamento(mensagem: string): AcaoPlano | null {
  const texto = normalizarTexto(mensagem)
  if (PERGUNTA.test(texto) || PADROES_DE_OCASIAO.some(([, padrao]) => padrao.test(texto))) return null
  const valor = mensagem.match(COM_CIFRAO) ?? mensagem.match(COM_REAIS)
  if (!valor) return null
  const tetoCentavos = emCentavos(valor[1], valor[2])
  const itens = itensDoOrcamento(mensagem.replace(valor[0], ' ').replace(/^\s*reais\b/i, ' '))
  return tetoCentavos > 0 && itens.length > 0 ? { tipo: 'orcamento', tetoCentavos, itens } : null
}
