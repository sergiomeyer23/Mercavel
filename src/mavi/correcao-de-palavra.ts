import { tokensDe, type BaseMavi } from './base'
import { ehPalavraForaDoMercado } from './fora-do-mercado'
import { PRODUTOS_CANONICOS } from './produtos-canonicos'
import { singularizar } from './singularizar'

// Correção de grafia contra as palavras do catálogo, com veto: o título dos
// produtos tem palavra que não nomeia produto ("aroma", "cocada"), e cair nela
// troca o pedido em silêncio.

/** Abaixo disso a palavra é ligação ou medida e não diz qual é o produto. */
const LETRAS_DE_PALAVRA_QUE_NOMEIA = 4
/** "Panettone" abre dezenas de títulos; "Cocada" e "Aroma" abrem um só, e foi neles que a correção caiu. */
const PRODUTOS_QUE_A_PALAVRA_ABRE = 2

const PALAVRAS_CANONICAS = PRODUTOS_CANONICOS.flatMap(({ nome, sinonimos, tipos }) =>
  [nome, ...sinonimos, ...tipos].flatMap(tokensDe),
)

const vocabularioPorBase = new WeakMap<BaseMavi, Set<string>>()

function palavrasQueAbremNomes({ indexados }: BaseMavi): string[] {
  const contagem = new Map<string, number>()
  for (const { nomeNormalizado } of indexados) {
    const [primeira] = nomeNormalizado.split(' ')
    contagem.set(primeira, (contagem.get(primeira) ?? 0) + 1)
  }
  return [...contagem].filter(([, vezes]) => vezes >= PRODUTOS_QUE_A_PALAVRA_ABRE).map(([palavra]) => palavra)
}

/**
 * O que nomeia produto: o dataset canônico, as marcas, os tipos e as palavras que abrem
 * o nome de mais de um produto. Marca entra porque não está no dataset e "heinekem"
 * precisa continuar virando Heineken.
 */
function vocabularioDeProduto(base: BaseMavi): Set<string> {
  const guardado = vocabularioPorBase.get(base)
  if (guardado) return guardado
  const doCatalogo = base.indexados.flatMap(({ marcaNormalizada, tipo }) => [
    ...tokensDe(marcaNormalizada),
    ...tokensDe(tipo.nome),
  ])
  const nomes = [...PALAVRAS_CANONICAS, ...doCatalogo, ...palavrasQueAbremNomes(base)]
  const vocabulario = new Set(nomes.map(singularizar))
  vocabularioPorBase.set(base, vocabulario)
  return vocabulario
}

const nomeiaProduto = (base: BaseMavi, palavra: string): boolean =>
  palavra.length >= LETRAS_DE_PALAVRA_QUE_NOMEIA && vocabularioDeProduto(base).has(singularizar(palavra))

function distancia(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
  }
  return dp[a.length][b.length]
}

function palavraMaisParecida(base: BaseMavi, palavra: string): string {
  if (palavra.length < 4 || base.idsPorToken.has(palavra)) return palavra
  const limite = palavra.length <= 6 ? 1 : 2
  let melhor = palavra
  let melhorDistancia = limite + 1
  let melhorFrequencia = 0
  for (const [token, ids] of base.idsPorToken) {
    if (Math.abs(token.length - palavra.length) > limite) continue
    // Correção que troca o começo da palavra troca o produto: "frgo" virava
    // "figo" (distância 1) e entrava figo em calda no lugar do frango.
    if (token.slice(0, 2) !== palavra.slice(0, 2)) continue
    // Palavra curta só ganha letra que faltou ("lete", "piza"). Trocar ou cortar
    // letra de palavra de 4 cria outro produto: "gelo" -> gel, "vela" -> Veja.
    if (palavra.length === 4 && token.length !== 5) continue
    const d = distancia(palavra, token)
    // Empate vai para a palavra mais usada no catálogo.
    if (d < melhorDistancia || (d === melhorDistancia && d <= limite && ids.size > melhorFrequencia)) {
      melhor = token
      melhorDistancia = d
      melhorFrequencia = ids.size
    }
  }
  return melhor
}

/**
 * Corrige cada palavra do termo. Quando outra palavra já diz o produto ("leite
 * desnatdo"), a correção só refina; sozinha, ela decide o produto e passa pelo veto.
 */
export function corrigirPalavras(base: BaseMavi, palavras: string[]): string[] {
  const produtoJaDito = palavras.some(
    (palavra) => base.idsPorToken.has(singularizar(palavra)) && nomeiaProduto(base, palavra),
  )
  return palavras.map((palavra) => {
    const singular = singularizar(palavra)
    if (base.idsPorToken.has(singular)) return singular
    if (ehPalavraForaDoMercado(palavra)) return palavra
    const corrigida = palavraMaisParecida(base, palavra)
    return produtoJaDito || nomeiaProduto(base, corrigida) ? corrigida : palavra
  })
}
