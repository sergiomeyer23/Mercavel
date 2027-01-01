import { tokensDe } from './base'

// Fonte única dos atributos ("integral", "sem lactose"): o parser lê do pedido e
// o matching confere no nome do produto com a mesma regra.

interface Atributo {
  id: string
  noPedido: RegExp
  noProduto: RegExp
}

const ADJETIVOS: Atributo[] = [
  { id: 'semidesnatado', noPedido: /\bsemi ?desnatad[oa]\b/, noProduto: /\bsemi ?desnatado\b/ },
  { id: 'desnatado', noPedido: /(?<!\bsemi )\bdesnatad[oa]\b/, noProduto: /(?<!\bsemi )\bdesnatado\b/ },
  { id: 'integral', noPedido: /\bintegra(l|is)\b/, noProduto: /\bintegral\b/ },
  { id: 'soluvel', noPedido: /\bsoluvel\b/, noProduto: /\bsoluvel\b/ },
  { id: 'parboilizado', noPedido: /\bpar(boi|bo|aboi)lizad[oa]\b/, noProduto: /\bparboilizado\b/ },
  { id: 'caipira', noPedido: /\bcaipiras?\b/, noProduto: /\bcaipira\b/ },
  { id: 'fatiado', noPedido: /\bfatiad[oa]s?\b/, noProduto: /\bfatiad[oa]\b/ },
]

const AUSENCIAS: Atributo[] = [
  { id: 'sem_lactose', noPedido: /\b(sem|zero|s) lactose\b/, noProduto: /\b(sem|zero) lactose\b/ },
  {
    id: 'sem_acucar',
    noPedido:
      /\b(sem|zero|s) acucar\b|(?<=\b(refrigerante|refri|cocas?|coca cola|guarana|sprite|fanta|pepsi|red bull)\b.*)\bzero$/,
    noProduto: /\b(sem|zero) acucar(es)?\b|^refrigerante\b.*\bzero\b/,
  },
  {
    id: 'sem_alcool',
    noPedido: /\b(sem|zero|s) alcool\b|(?<=\b(cerveja|heineken|brahma|budweiser)\b.*)\bzero$/,
    noProduto: /\b(sem|zero) alcool\b|^cerveja\b.*\bzero\b/,
  },
]

const ATRIBUTOS = [...ADJETIVOS, ...AUSENCIAS]
const porId = new Map(ATRIBUTOS.map((atributo) => [atributo.id, atributo]))

const TAMANHOS_DE_FRALDA = ['p', 'm', 'g', 'xg', 'xxg', 'xxxg']
const ANIMAIS: Record<string, RegExp> = {
  cao: /\b(caes|cao|cachorr[oa]s?|dog)\b/,
  gato: /\bgat[oa]s?\b/,
}

const NEGACAO =
  '(?:que )?\\b(?:nao|sem|menos)(?: (?:quero|seja|sejam|ser|for|e|pode ser|o|a|os|as))*(?: que seja)? '

export interface LeituraDeAtributos {
  restricoes: string[]
  /** O texto sem os trechos negados: "leite sem ser desnatado" vira "leite". */
  textoSemNegacao: string
}

export function lerAtributos(texto: string): LeituraDeAtributos {
  const restricoes = new Set<string>()
  let textoSemNegacao = texto
  for (const { id, noPedido } of ADJETIVOS) {
    const negado = new RegExp(NEGACAO + noPedido.source)
    if (!negado.test(textoSemNegacao)) continue
    restricoes.add(`nao_${id}`)
    textoSemNegacao = textoSemNegacao.replace(negado, ' ').replace(/\s+/g, ' ').trim()
  }
  for (const { id, noPedido } of ATRIBUTOS) if (noPedido.test(textoSemNegacao)) restricoes.add(id)
  if (/\bracao\b/.test(texto)) {
    for (const [id, padrao] of Object.entries(ANIMAIS)) if (padrao.test(texto)) restricoes.add(id)
  }
  if (/\bfraldas?\b/.test(texto)) {
    const tamanho = tokensDe(texto).find((token) => TAMANHOS_DE_FRALDA.includes(token))
    if (tamanho) restricoes.add(`fralda_${tamanho}`)
  }
  return { restricoes: [...restricoes], textoSemNegacao }
}

/** Tira do termo o que o filtro de atributos já garante, para não exigir a mesma grafia no nome. */
export function semAtributos(texto: string): string {
  let resto = texto
  for (const { noPedido } of ATRIBUTOS) resto = resto.replace(noPedido, ' ')
  if (/\bfraldas?\b/.test(resto)) resto = resto.replace(/\b(tamanho|p|m|g|x{1,3}g)\b/g, ' ')
  if (/\bracao\b/.test(resto)) for (const padrao of Object.values(ANIMAIS)) resto = resto.replace(padrao, ' ')
  return resto.replace(/\s+/g, ' ').trim()
}

const VARIANTES_ESPECIAIS =
  /\b(zero|light|diet|(sem|menos) (acucar|acucares|gluten|lactose|alcool)|descafeinado)\b/

/** "coca 2l" é a comum: a zero só entra se for pedida ou se não houver outra. */
export function ehVarianteNaoPedida(nome: string, pedido: string): boolean {
  return VARIANTES_ESPECIAIS.test(nome) && !VARIANTES_ESPECIAIS.test(pedido)
}

export function restricaoConhecida(restricao: string): boolean {
  const id = restricao.replace(/^nao_/, '')
  return (
    porId.has(id) || id in ANIMAIS || id === 'em_po' || TAMANHOS_DE_FRALDA.includes(id.replace('fralda_', ''))
  )
}

export function nomeAtendeRestricao(nome: string, restricao: string): boolean {
  if (restricao.startsWith('nao_')) return !nomeAtendeRestricao(nome, restricao.slice(4))
  if (restricao === 'em_po') return /\bem po\b|^cafe\b(?!.*\b(soluvel|capsulas?|graos)\b)/.test(nome)
  if (restricao.startsWith('fralda_')) return tokensDe(nome).includes(restricao.replace('fralda_', ''))
  return (porId.get(restricao)?.noProduto ?? ANIMAIS[restricao])?.test(nome) ?? true
}
