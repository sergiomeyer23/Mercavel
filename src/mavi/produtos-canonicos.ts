import produtosJson from './dados/produtos-canonicos.json'
import { normalizarTexto, tokensDe } from './base'
import { singularizar } from './singularizar'
import type { CategoriaCanonica } from './contratos'

// O universo da Mavi: o que é produto de supermercado, exista ou não na coleta.
// Complementa o catálogo; quem tem preço continua sendo decidido por ele.

export interface ProdutoCanonico {
  nome: string
  categoria: CategoriaCanonica
  sinonimos: string[]
  /** Nomes do mesmo tipo separados por barra: "nanica/caturra". */
  tipos: string[]
  /** In natura: nunca é trocado por industrializado que leva o nome no título. */
  fresco: boolean
}

export interface CanonicoAchado {
  produto: ProdutoCanonico
  variante: string | null
}

type EntradaCanonica = Pick<ProdutoCanonico, 'nome' | 'categoria'> & Partial<ProdutoCanonico>

export const PRODUTOS_CANONICOS: ProdutoCanonico[] = (produtosJson as EntradaCanonica[]).map((entrada) => ({
  sinonimos: [],
  tipos: [],
  fresco: false,
  ...entrada,
}))

const LIGACOES = new Set(['de', 'da', 'do', 'para', 'pra', 'em'])
/** "maço de coentro", "pé de alface": como se compra, não o que se compra. */
const PORCAO_NA_FRENTE =
  /^(macos?|pes?|cabecas?|cachos?|dentes?|molhos?|ramos?|espigas?|pedacos?|saquinhos?|fatias?) de /
const QUALIDADE = new Set(
  'bem fresco fresca maduro madura organico organica grande pequeno pequena medio media bonito bonita'.split(
    ' ',
  ),
)

/** Mesma chave para plural, acento, hífen e "de": "Limões" e "limao", "banana da terra" e "banana terra". */
export function chaveCanonica(texto: string): string {
  return tokensDe(texto)
    .filter((palavra) => !LIGACOES.has(palavra))
    .map(singularizar)
    .join(' ')
}

const semQualidade = (termo: string): string =>
  tokensDe(termo)
    .filter((palavra) => !QUALIDADE.has(singularizar(palavra)))
    .join(' ')

function indexarCanonicos(produtos: ProdutoCanonico[]): Map<string, CanonicoAchado> {
  const indice = new Map<string, CanonicoAchado>()
  for (const produto of produtos) {
    for (const nome of [produto.nome, ...produto.sinonimos]) {
      indice.set(chaveCanonica(nome), { produto, variante: null })
    }
    for (const variante of produto.tipos) {
      for (const nome of variante.split('/')) {
        indice.set(chaveCanonica(`${produto.nome} ${nome}`), { produto, variante })
      }
    }
  }
  return indice
}

const indiceCanonico = indexarCanonicos(PRODUTOS_CANONICOS)

/** "Cara, me vê arroz" chama a Mavi; só com acento é o tubérculo. */
const ehVocativo = (termo: string, textoOriginal: string): boolean =>
  /^caras?$/.test(normalizarTexto(termo)) && !/\bcará/i.test(textoOriginal.normalize('NFC'))

/** O termo inteiro precisa ser o produto: "iogurte de maçã" não é maçã, "banana de unicórnio" não é banana. */
export function acharCanonico(termo: string, textoOriginal: string = termo): CanonicoAchado | null {
  if (ehVocativo(termo, textoOriginal)) return null
  const normalizado = normalizarTexto(termo)
  const semPorcao = normalizado.replace(PORCAO_NA_FRENTE, '')
  for (const tentativa of [normalizado, semPorcao, semQualidade(semPorcao)]) {
    const achado = indiceCanonico.get(chaveCanonica(tentativa))
    if (achado) return achado
  }
  return null
}

/** O selo do item sem preço: o mesmo no card, no texto e na comparação. */
export const SEM_PRECO_NOS_MERCADOS = 'Ainda sem preço nos mercados que acompanho'

export const contemPalavras = (texto: string, trecho: string): boolean => ` ${texto} `.includes(` ${trecho} `)

export const rotuloCanonico = ({ nome, variante }: { nome: string; variante: string | null }): string =>
  variante ? `${nome} (${variante})` : nome
