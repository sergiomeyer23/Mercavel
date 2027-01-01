import { normalizarTexto } from './base'
import type { ItemParser, SaidaParser } from './contratos'
import { parsearItem } from './item-parser'
import { parsearMensagemRegras } from './parser-regras'
import type { AcaoPlano, PlanoDeAcoes, ReferenciaItem } from './plano-acoes'
import { lerReferenciaPura, lerTotalNoMercado } from './referencias-na-mensagem'

// "Tira o café, coloca dois leites e vê onde fica mais barato": corta a frase onde
// começa um comando novo e converte cada pedaço com o parser de regras. Na dúvida em
// qualquer pedaço, devolve null e a frase inteira segue o fluxo de uma ação.

type Familia = 'remover' | 'adicionar' | 'trocar' | 'mudar' | 'total'

const GENTILEZA = String.raw`(?:(?:pode|poderia|por favor|depois|entao|ai|agora|tambem|me)\s+)*`
const LUGAR_OU_VALOR = '(?:onde|em qual mercado|qual mercado|quanto)'
const FECHO = [
  '(?:fecha|fechar|feche) a conta',
  `(?:(?:ve|ver|veja|diz|fala|mostra|calcula|compara)\\s+)?${LUGAR_OU_VALOR}`,
  'compar(?:a|ar|e)',
  '(?:(?:ve|diz|fala|mostra|calcula)\\s+)?(?:qual (?:e )?)?o total',
].join('|')

const COMECOS: [Familia, string][] = [
  ['total', FECHO],
  [
    'remover',
    '(?:tir(?:a|ar|e)|remov(?:e|er|a)|retir(?:a|ar|e)|exclu(?:i|ir|a)|apag(?:a|ar|ue)|risc(?:a|ar))(?! (?:manchas?|limo))',
  ],
  [
    'adicionar',
    '(?:coloc(?:a|ar)|coloque|adicion(?:a|ar|e)|poe|bot(?:a|ar|e)|acrescent(?:a|ar|e)|inclu(?:i|ir|a)|quero|preciso|compr(?:a|ar|e)|pega|traz)',
  ],
  ['trocar', '(?:troc(?:a|ar)|troque|substitu(?:i|ir|a))'],
  ['mudar', '(?:mud(?:a|ar|e)|alter(?:a|ar|e)|aument(?:a|ar|e)|diminu(?:i|ir|a)|deix(?:a|ar|e))'],
]
const PADRAO_DA_FAMILIA = COMECOS.map(
  ([familia, comeco]) => [familia, new RegExp(`^${GENTILEZA}(?:${comeco})(?![a-z])`)] as const,
)
const CORTE = new RegExp(
  `(?:\\s*[,;.!]+\\s*(?:e\\s+)?|\\s+e\\s+)(?=${GENTILEZA}(?:${COMECOS.map(([, comeco]) => comeco).join('|')})(?![a-z]))`,
  'g',
)
/** Fecho sem produto: "vê onde fica mais barato", "quanto fica tudo", "compara". */
const FECHO_SEM_PRODUTO = new RegExp(
  `^${GENTILEZA}(?:(?:fecha|fechar|feche) a conta|(?:(?:ve|ver|veja|diz|fala|mostra|calcula|compara)\\s+)?${LUGAR_OU_VALOR}\\s+(?:(?:que|e|eu|ta|esta|fica|ficou|sai|da|deu|vai|vou|dar|gastar|mais|menos|barat[oa]|em conta|tudo|isso|a lista|no total|ao todo)(?:\\s|$))+|compar(?:a|ar|e)(?: (?:tudo|a lista|(?:os )?precos?))*|(?:(?:ve|diz|fala|mostra|calcula)\\s+)?(?:qual (?:e )?)?o total)$`,
)

const CONFIANCA_MINIMA = 0.8

/** Uma letra por letra, sem acento: o corte achado aqui vale na mensagem original. */
function semAcentos(texto: string): string {
  return texto
    .split('')
    .map((letra) => letra.normalize('NFD').charAt(0).toLowerCase())
    .join('')
}

const familiaDe = (segmento: string): Familia | null =>
  PADRAO_DA_FAMILIA.find(([, padrao]) => padrao.test(semAcentos(segmento)))?.[0] ?? null

function segmentar(mensagem: string): string[] {
  const original = mensagem.normalize('NFC')
  const segmentos: string[] = []
  let inicio = 0
  for (const corte of semAcentos(original).matchAll(CORTE)) {
    segmentos.push(original.slice(inicio, corte.index))
    inicio = corte.index + corte[0].length
  }
  segmentos.push(original.slice(inicio))
  return segmentos.map((segmento) => segmento.replace(/^[\s,;.!]+|[\s,;.!?]+$/g, '')).filter(Boolean)
}

const referenciaDe = (termo: string | null): ReferenciaItem =>
  termo ? { tipo: 'termo', termo } : { tipo: 'ultimo' }

/** O texto da pessoa guarda marca e tamanho; o termo reescrito ("leite desnatado") vence quando mudou. */
function destinoDaTroca({ termo, textoOriginal }: ItemParser): string {
  return textoOriginal && parsearItem(textoOriginal)?.termo === termo ? textoOriginal : termo
}

function acoesDoParser(parser: SaidaParser, segmento: string): AcaoPlano[] | null {
  const { acao, itens, alvoTermo, termosNegados = [], novaQuantidade, novaUnidade } = parser
  if (parser.confianca < CONFIANCA_MINIMA) return null
  switch (acao) {
    case 'adicionar':
    case 'montar_lista':
      return itens.length > 0 && termosNegados.length === 0 ? [{ tipo: 'adicionar', itens }] : null
    case 'remover': {
      const alvos = termosNegados.length > 0 ? termosNegados : [alvoTermo].filter((termo) => termo !== null)
      return alvos.length > 0
        ? alvos.map((termo) => ({ tipo: 'remover', referencia: referenciaDe(termo) }))
        : null
    }
    case 'trocar':
      // "troca o leite por café, chá": não dá para saber o que é destino e o que é item novo.
      if (itens.length !== 1 || /,(?!\d)|\se\s/i.test(segmento)) return null
      return [{ tipo: 'trocar', referencia: referenciaDe(alvoTermo), destino: destinoDaTroca(itens[0]) }]
    case 'mudar_quantidade':
      // O plano não leva unidade: "pra 3 kg" viraria 3 unidades.
      if (!novaQuantidade || novaUnidade) return null
      return [
        { tipo: 'mudar_quantidade', referencia: referenciaDe(alvoTermo), quantidade: novaQuantidade },
      ]
    case 'comparar_total':
      return [{ tipo: 'total' }]
    case 'comparar_produto':
      return itens[0] ? [{ tipo: 'buscar', termo: itens[0].termo }] : [{ tipo: 'total' }]
    default:
      return null
  }
}

/** O que cada verbo pode virar. "tira" sozinho o parser lê como item: aí ele não entendeu o pedaço. */
const ACOES_DA_FAMILIA: Record<Familia, AcaoPlano['tipo'][]> = {
  remover: ['remover'],
  adicionar: ['adicionar', 'mudar_quantidade'],
  trocar: ['trocar'],
  mudar: ['mudar_quantidade'],
  total: ['total', 'buscar'],
}

function converterSegmento(segmento: string): AcaoPlano[] | null {
  const acoes = lerSegmento(segmento)
  const esperadas = ACOES_DA_FAMILIA[familiaDe(segmento) ?? 'adicionar']
  return acoes?.every(({ tipo }) => esperadas.includes(tipo)) ? acoes : null
}

function lerSegmento(segmento: string): AcaoPlano[] | null {
  const direta = lerReferenciaPura(segmento) ?? lerTotalNoMercado(segmento)
  if (direta) return [direta]
  if (FECHO_SEM_PRODUTO.test(normalizarTexto(segmento))) return [{ tipo: 'total' }]
  return acoesDoParser(parsearMensagemRegras(segmento), segmento)
}

export function lerMultiAcao(mensagem: string): PlanoDeAcoes | null {
  const segmentos = segmentar(mensagem)
  const familias = new Set(segmentos.map(familiaDe).filter(Boolean))
  if (segmentos.length < 2 || familias.size < 2) return null
  const acoes: PlanoDeAcoes = []
  for (const segmento of segmentos) {
    const convertidas = converterSegmento(segmento)
    if (!convertidas) return null
    acoes.push(...convertidas)
  }
  return acoes
}
