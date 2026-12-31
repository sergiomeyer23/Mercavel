import { normalizarTexto } from './base'
import type { TamanhoEmbalagem, UnidadeCompra } from './contratos'

// Quantidade, peso e tamanho em português falado. Tudo é reduzido a "número
// unidade" ("um quilo e meio" -> "1.5 kg") e só depois separado do produto.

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
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  cem: 100,
  duzentos: 200,
  trezentos: 300,
  quatrocentos: 400,
  quinhentos: 500,
  seiscentos: 600,
  setecentos: 700,
  oitocentos: 800,
  novecentos: 900,
}

const NUMERO_FALADO = Object.keys(NUMEROS).join('|')
const MEDIDA = 'kg|g|l|ml|duzias?|bandejas?|fardos?|caixas?|pacotes?'
// Recipiente sem unidade própria no contrato: conta como unidade avulsa.
const RECIPIENTE =
  'un|latas?|garrafas?|rolos?|saches?|potes?|vidros?|barras?(?= de chocolate)|tubos?|saquinhos?|latinhas?'

const ABREVIACOES: [RegExp, string][] = [
  [/(?<![a-z])(kilos?|quilos?|kgs)\b/g, 'kg'],
  [/(?<![a-z])(gramas?|grs?)\b/g, 'g'],
  [/(?<![a-z])(litros?|lts?)\b/g, 'l'],
  [/(?<![a-z])mls\b/g, 'ml'],
  [/(?<![a-z])(unidades?|unids?|unds?)\b/g, 'un'],
  [/\b(pcts?|pcs?|pkts?|pacts?)\b/g, 'pacote'],
  [/\bcxs?\b/g, 'caixa'],
  // Engradado é a caixa de garrafas retornáveis: conta como caixa.
  [/\bengradados?\b/g, 'caixa'],
  [/\bcartelas?\b/g, 'bandeja'],
  [/\b(dz|duz)\b/g, 'duzia'],
]

export function lerNumero(texto: string): number | null {
  if (/^\d+([.,]\d+)?$/.test(texto)) return Number(texto.replace(',', '.'))
  return NUMEROS[texto] ?? null
}

/** Normaliza sem perder decimal, fração nem "c/" e "s/". */
export function normalizarComMedidas(segmento: string): string {
  const protegido = segmento
    .replace(/½/g, '1/2')
    .replace(/\b(\d)\s*\/\s*([234])\b/g, (_, a: string, b: string) => {
      return String(Math.round((Number(a) / Number(b)) * 1000) / 1000)
    })
    .replace(/\b(\d{1,3})\.(\d{3})(?=\s*(g|gr|gramas?|ml)\b)/gi, '$1$2')
    .replace(/(^|\s)c\/\s*/gi, '$1com ')
    .replace(/(^|\s)s\/\s*/gi, '$1sem ')
    .replace(/(\d)[.,](\d)/g, '$1v$2')
  let texto = normalizarTexto(protegido).replace(/(\d)v(\d)/g, '$1.$2')
  for (const [padrao, unidade] of ABREVIACOES) texto = texto.replace(padrao, unidade)
  return texto
}

function numerosFaladosEmDigitos(texto: string): string {
  const valor = (palavra: string): string => String(NUMEROS[palavra])
  return texto
    .replace(
      new RegExp(
        `\\b(cem|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos) e (${NUMERO_FALADO})\\b`,
        'g',
      ),
      (_, centena: string, resto: string) => String(NUMEROS[centena] + NUMEROS[resto]),
    )
    .replace(
      new RegExp(`\\b(vinte|trinta|quarenta|cinquenta) e (${NUMERO_FALADO})\\b`, 'g'),
      (_, dezena: string, unidade: string) => String(NUMEROS[dezena] + NUMEROS[unidade]),
    )
    .replace(new RegExp(`^(${NUMERO_FALADO})(?= )`), valor)
    .replace(new RegExp(`\\b(${NUMERO_FALADO})(?= (${MEDIDA}|${RECIPIENTE})\\b)`, 'g'), valor)
}

function meiosEmDecimal(texto: string): string {
  return texto
    .replace(new RegExp(`\\b(\\d+) e mei[oa] (${MEDIDA})\\b`), '$1.5 $2')
    .replace(new RegExp(`\\b(\\d+) ?(${MEDIDA}) e mei[oa]\\b`), '$1.5 $2')
    .replace(new RegExp(`^(${MEDIDA}) e mei[oa]\\b`), '1.5 $1')
    .replace(new RegExp(`\\bmei[oa] (${MEDIDA})\\b`), '0.5 $1')
    .replace(new RegExp(`^(${MEDIDA}) (?=de |[a-z])`), '1 $1 ')
    .replace(new RegExp(`^(${RECIPIENTE}) de `), '1 $1 de ')
}

// Vendido no balcão: "500 g de picanha" é quantidade comprada. Nos demais, o
// peso é o tamanho do pacote ("5 kg de arroz").
const CORTE_NO_COMECO =
  /^(picanha|carne|frango|alcatra|maminha|fraldinha|contra ?file|coxao|patinho|acem|paleta|musculo|costel|cupim|bisteca|bife|figado|lombo|pernil|panceta|file (de (peito|frango)|mignon)|peito(?! de peru)|coxa|coxinha da asa|sobrecoxa|asa|meio da asa|coracao|moela)/
const VENDIDO_POR_PESO = /\b(banana|tomate|cebola|batata|cenoura|queijo|presunto|mortadela|mussarela)s?\b/

export interface MedidaLida {
  quantidade: number
  unidade: UnidadeCompra
  tamanho: TamanhoEmbalagem | null
  resto: string
}

const UNIDADE_POR_PREFIXO: [string, UnidadeCompra][] = [
  ['duzia', 'duzia'],
  ['bandeja', 'bandeja'],
  ['fardo', 'fardo'],
  ['caixa', 'caixa'],
  ['pacote', 'pacote'],
]

function unidadeDeCompra(palavra: string | undefined): UnidadeCompra {
  return UNIDADE_POR_PREFIXO.find(([prefixo]) => palavra?.startsWith(prefixo))?.[1] ?? 'un'
}

function pesoOuVolumeNoComeco(texto: string): MedidaLida | null {
  const achado = texto.match(/^(\d+(?:\.\d+)?) ?(kg|g|l|ml) (?:de )?(.+)$/)
  if (!achado) return null
  const valor = Number(achado[1])
  const unidade = achado[2] as 'kg' | 'g' | 'l' | 'ml'
  const resto = achado[3]
  const ehPeso = unidade === 'kg' || unidade === 'g'
  // "500g de queijo" é o pacote de 500 g; multiplicar por 500 estouraria o total.
  const pacotePequeno = unidade === 'g' && valor < 1000
  const compradoPorPeso =
    ehPeso && (CORTE_NO_COMECO.test(resto) || (VENDIDO_POR_PESO.test(resto) && !pacotePequeno))
  if (compradoPorPeso) return { quantidade: valor, unidade, tamanho: null, resto }
  return { quantidade: 1, unidade: 'un', tamanho: { valor, unidade }, resto }
}

function contagem(texto: string): Omit<MedidaLida, 'tamanho'> {
  const vezes = texto.match(/^(\d+) ?x (.+)$/)
  if (vezes) return { quantidade: Number(vezes[1]), unidade: 'un', resto: vezes[2] }

  const inicio = texto.match(new RegExp(`^(\\d+(?:\\.\\d+)?) (?:(${MEDIDA}|${RECIPIENTE}) )?(?:de )?(.+)$`))
  if (inicio) return { quantidade: Number(inicio[1]), unidade: unidadeDeCompra(inicio[2]), resto: inicio[3] }

  const fim = texto.match(/^(.+?) (?:x ?(\d+)|(\d+) ?x)$/)
  if (fim) return { quantidade: Number(fim[2] ?? fim[3]), unidade: 'un', resto: fim[1] }

  const coletivoNoFim = texto.match(
    /^(.+?) (\d+) (duzias?|bandejas?|fardos?|caixas?|pacotes?|latas?|garrafas?)$/,
  )
  if (coletivoNoFim) {
    return {
      quantidade: Number(coletivoNoFim[2]),
      unidade: unidadeDeCompra(coletivoNoFim[3]),
      resto: coletivoNoFim[1],
    }
  }
  return { quantidade: 1, unidade: /\bbandeja\b/.test(texto) ? 'bandeja' : 'un', resto: texto }
}

function tamanhoNoMeio(texto: string): { tamanho: TamanhoEmbalagem; resto: string } | null {
  const achado = texto.match(/(?<![\w.])(\d+(?:\.\d+)?) ?(kg|g|ml|l|un|rolos?)\b/)
  if (!achado) return null
  const unidade = achado[2].startsWith('rolo') ? 'un' : (achado[2] as TamanhoEmbalagem['unidade'])
  const resto = texto
    .replace(achado[0], ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ (de|com|c)$/, '')
  return { tamanho: { valor: Number(achado[1]), unidade }, resto }
}

/** Recebe texto já passado por normalizarComMedidas e sem cortesia no começo. */
export function lerMedida(textoNormalizado: string): MedidaLida {
  const texto = meiosEmDecimal(numerosFaladosEmDigitos(textoNormalizado))
  const pesado = pesoOuVolumeNoComeco(texto)
  if (pesado && pesado.unidade !== 'un') return pesado

  const contado = pesado ? { quantidade: 1, unidade: 'un' as const, resto: pesado.resto } : contagem(texto)
  if (pesado?.tamanho) return { ...contado, tamanho: pesado.tamanho }
  const comTamanho = tamanhoNoMeio(contado.resto)
  return { ...contado, tamanho: comTamanho?.tamanho ?? null, resto: comTamanho?.resto ?? contado.resto }
}
