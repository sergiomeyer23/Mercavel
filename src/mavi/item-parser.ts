import { lerAtributos } from './atributos'
import type { ItemParser, UnidadeCompra } from './contratos'
import { lerMedida, normalizarComMedidas } from './medidas'

// Da mensagem para os itens: separa segmentos, tira cortesia, reconhece negação
// e atributo solto. Comando ("tira", "troca") é assunto de parser-regras.ts.

const CORTESIA_NO_COMECO = new RegExp(
  '^(por favor|por gentileza|pra mim|para mim|aqui|ai|entao|e|tambem|mais|' +
    'quero|queria|gostaria|vou (querer|levar|precisar)|(to|tou|estou|tava) (precisando|querendo)|precis(o|amos)|' +
    'pode|poderia|da pra|pega|pegar|coloca|colocar|coloque|adicion(a|ar|e)|acrescent(a|ar|e)|inclu(i|ir|a)|' +
    'bota|botar|poe|compra|comprar|compre|anota|anotar|anote|traz|trazer|manda|mandar|' +
    'me (ve|da|traz|passa|manda|arruma)|falta|faltou|(ta )?faltando|acabou|(dessa|desta) vez|por|de|do|da|o|a|os|as)\\s+',
)
const CORTESIA_NO_FIM =
  /\s+(por favor|por gentileza|pra mim|para mim|(na|da) (minha )?lista|ai|obrigad[oa]|pfv|pls)$/

const COMECO_NEGADO =
  /^(?:(?:mas|e|eu)\s+)*(?:nao\s+(?:quero|queria|precis[ao]|precisamos|vou querer|coloc(?:a|ar|que)|poe|bota|compr[ae]|peg(?:a|ue)|adicion[ae]|traz|inclui)(?:\s+(?:mais|nada|comprar|levar|colocar))*|nada de|menos|esquec[ea]|cancela|exceto|tirando|sem)\s+(?:(?:de|do|da)\s+)?(?:(?:o|a|os|as)\s+)?(.+)$/

// " e " que faz parte do nome ou da medida e não separa itens.
const E_QUE_NAO_SEPARA: RegExp[] = [
  /([áa]gua) e (sal)\b/gi,
  /(coxas?) e (sobrecoxas?)\b/gi,
  /(peito) e (ponta de peito)\b/gi,
  /(alho) e (sal)\b/gi,
  /(cebola) e (salsa)\b/gi,
  /(vinte|trinta|quarenta|cinquenta) e (uma?|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove)\b/gi,
  /(quilos?|kilos?|kg|gramas?|litros?|l|d[uú]zias?|\d+|uma?|dois|duas|tr[eê]s|quatro|cinco) e (mei[oa])\b/gi,
  // "três pacotes e meio": o "e meio" fecha a quantidade do coletivo, não separa item.
  /(pacotes?|caixas?|fardos?|bandejas?|d[uú]zias?|latas?|garrafas?|rolos?) e (mei[oa])\b/gi,
]
const E_PROTEGIDO = '\u0001'

function repetirAte<T>(valor: T, passo: (atual: T) => T): T {
  const proximo = passo(valor)
  return proximo === valor ? valor : repetirAte(proximo, passo)
}

export function tirarCortesia(texto: string): string {
  return repetirAte(texto, (atual) =>
    atual.replace(CORTESIA_NO_COMECO, '').replace(CORTESIA_NO_FIM, '').trim(),
  )
}

export function limparTermo(termo: string): string {
  const semVerbo = termo.replace(
    /\b(por favor|pra mim|para mim|quero|preciso de|preciso|pega|coloca|adiciona|compra|comprar)\b/g,
    ' ',
  )
  return tirarCortesia(semVerbo.replace(/\s+/g, ' ').trim()).replace(/ (de|com)$/, '')
}

function tetoDaQuantidade(unidade: UnidadeCompra): number {
  // O teto de 99 é para item contável; aplicado em grama, "600g" virava 99 g.
  if (unidade === 'g' || unidade === 'ml') return 100_000
  if (unidade === 'kg' || unidade === 'l') return 1_000
  return 99
}

export function parsearItem(segmentoOriginal: string): ItemParser | null {
  const normalizado = tirarCortesia(normalizarComMedidas(segmentoOriginal))
  if (!normalizado) return null

  // "da marca pilão 500g": o tamanho no fim não faz parte do nome da marca.
  const comMarca = normalizado.match(/\bda marca ([a-z0-9 ]+?)(?= \d+(?:\.\d+)? ?(?:kg|g|ml|l|un)\b|$)/)
  const semMarca = comMarca ? normalizado.replace(comMarca[0], ' ').replace(/\s+/g, ' ').trim() : normalizado

  const { restricoes, textoSemNegacao } = lerAtributos(semMarca)
  const { quantidade, unidade, tamanho, resto } = lerMedida(textoSemNegacao)
  const termo = limparTermo(resto)
  if (termo.length < 2) return null
  return {
    termo,
    textoOriginal: segmentoOriginal.trim(),
    quantidadeCompra: Math.min(Math.max(quantidade, 0.01), tetoDaQuantidade(unidade)),
    unidadeCompra: unidade,
    marca: comMarca?.[1].trim() ?? null,
    tamanhoEmbalagem: tamanho,
    restricoes,
    confianca: 0.92,
  }
}

interface Segmento {
  texto: string
  negado: boolean
}

function segmentosDaLista(mensagem: string): Segmento[] {
  let protegida = mensagem.replace(/(\d),(\d)/g, '$1v$2').replace(/\s+nem\s+/gi, ', não quero ')
  for (const padrao of E_QUE_NAO_SEPARA) protegida = protegida.replace(padrao, `$1${E_PROTEGIDO}$2`)

  return protegida.split(/[\n;,+]+/).flatMap((parte) => {
    let negado = false
    return parte
      .split(/\s+e\s+/i)
      .map((pedaco) =>
        pedaco
          .replaceAll(E_PROTEGIDO, ' e ')
          .replace(/^\s*[-•*]\s*/, '')
          .replace(/^\s*\d+[.)]\s+/, '')
          .replace(/(\d)v(\d)/g, '$1,$2')
          .trim(),
      )
      .filter(Boolean)
      .map((texto) => {
        const normalizado = normalizarComMedidas(texto)
        // "não quero leite e café" nega os dois; um novo verbo encerra a negação.
        const abreNegacao = COMECO_NEGADO.test(normalizado)
        const abrePedido = /^(quero|coloca|adiciona|bota|poe|pega|compra)\b/.test(normalizado)
        negado = abreNegacao || (negado && !abrePedido)
        return { texto, negado }
      })
  })
}

/** Restrições do segmento quando ele é só atributo: "sem lactose", "menos o integral". */
function atributoSolto(texto: string): string[] | null {
  const normalizado = tirarCortesia(normalizarComMedidas(texto))
  const { restricoes, textoSemNegacao } = lerAtributos(normalizado)
  if (restricoes.length === 0) return null
  if (textoSemNegacao === '') return restricoes
  const palavras = textoSemNegacao.split(' ').filter((p) => !['o', 'a', 'que', 'seja', 'e'].includes(p))
  const soAtributo =
    /^((sem|zero) (lactose|acucar|alcool)|integral|(semi ?)?desnatad[oa]|soluvel|parboilizad[oa]|caipira|fatiad[oa])$/
  return soAtributo.test(palavras.join(' ')) ? restricoes : null
}

export interface LeituraDaLista {
  itens: ItemParser[]
  termosNegados: string[]
  totalDeSegmentos: number
  segmentosLidos: number
  primeiroSegmento: string
}

export function lerItensDaLista(mensagem: string): LeituraDaLista {
  const segmentos = segmentosDaLista(mensagem)
  const itens: ItemParser[] = []
  const termosNegados: string[] = []
  let segmentosLidos = 0

  for (const { texto, negado } of segmentos) {
    const atributos = atributoSolto(texto)
    const anterior = itens.at(-1)
    if (atributos && anterior) {
      anterior.restricoes = [...new Set([...anterior.restricoes, ...atributos])]
      segmentosLidos += 1
      continue
    }
    const atributoPositivo = atributos?.every((restricao) => !restricao.startsWith('nao_')) ?? false
    if (negado && !atributoPositivo) {
      const normalizado = normalizarComMedidas(texto)
      const termo = limparTermo(normalizado.match(COMECO_NEGADO)?.[1] ?? normalizado)
      if (termo) termosNegados.push(termo)
      segmentosLidos += 1
      continue
    }
    const item = parsearItem(texto)
    if (!item) continue
    itens.push(item)
    segmentosLidos += 1
  }
  return {
    itens: itens.slice(0, 30),
    termosNegados,
    totalDeSegmentos: segmentos.length,
    segmentosLidos,
    primeiroSegmento: segmentos[0]?.texto ?? '',
  }
}
