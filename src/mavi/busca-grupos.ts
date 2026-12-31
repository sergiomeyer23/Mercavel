import { buscarNaLista, type GrupoDeTipo } from '../busca-lista'
import type { Tipo } from '../taxonomia'
import { nomeAtendeRestricao } from './atributos'
import { normalizarTexto, tokensDe, type BaseMavi, type ProdutoIndexado } from './base'
import { ehFresco, PALAVRAS_DISPENSAVEIS, TIPO_DOS_FRESCOS } from './vocabulario'

// Do termo aos grupos de produto do catálogo, com as guardas que impedem troca
// silenciosa: grafia, sabor/ingrediente, marca com vários produtos e fresco.

const PALAVRAS_VAZIAS = ['de', 'da', 'do', 'das', 'dos', 'para', 'com', 'pra', 'pro', 'tamanho']
/** Abaixo disso, o começo comum é coincidência: "vina" não é "vinagre". */
const PARTE_MINIMA_DA_PALAVRA = 0.6
const DOMINIO_DA_MARCA = 0.6
const COBERTURA_DE_PALAVRA_COMUM = 0.5
const EM_CONSERVA = /\b(em calda|em conserva|cristalizad[oa])\b/i
const PALAVRAS_DE_INGREDIENTE = new Set(['carne', 'moida', 'arroz'])

export interface BuscaDeGrupos {
  grupos: GrupoDeTipo[]
  /** Antes das guardas: servem de alternativa visível quando nada passa. */
  gruposBrutos: GrupoDeTipo[]
  /** As palavras que acharam algo, já corrigidas. */
  palavras: string[]
}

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

function corrigirPalavra(base: BaseMavi, palavra: string): string {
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

export function singularizar(palavra: string): string {
  if (palavra.length < 4) return palavra
  if (/[oa]es$/.test(palavra)) return palavra.replace(/[oa]es$/, 'ao')
  if (/eses$/.test(palavra)) return palavra.replace(/eses$/, 'es')
  if (/[aeo]res$/.test(palavra)) return palavra.replace(/es$/, '')
  if (/ais$/.test(palavra)) return palavra.replace(/ais$/, 'al')
  return palavra.replace(/s$/, '')
}

function comecoPorAcaso(base: BaseMavi, palavra: string): boolean {
  if (base.idsPorToken.has(palavra) || base.idsPorToken.has(`${palavra}s`)) return false
  const completas = [...base.idsPorToken.keys()].filter((token) => token.startsWith(palavra))
  return completas.length > 0 && completas.every((t) => palavra.length / t.length < PARTE_MINIMA_DA_PALAVRA)
}

function tentativasDePalavras(base: BaseMavi, palavras: string[]): string[][] {
  const singulares = palavras.map(singularizar)
  const corrigidas = palavras.map((palavra) => {
    const singular = singularizar(palavra)
    return base.idsPorToken.has(singular) ? singular : corrigirPalavra(base, palavra)
  })
  const essenciais = corrigidas.filter((palavra) => !PALAVRAS_DISPENSAVEIS.has(palavra))
  const vistas = new Set<string>()
  return [palavras, singulares, corrigidas, essenciais].filter((tentativa) => {
    const chave = tentativa.join(' ')
    if (!chave || vistas.has(chave)) return false
    vistas.add(chave)
    return !tentativa.some((palavra) => comecoPorAcaso(base, palavra))
  })
}

function comecaCom(grupo: GrupoDeTipo, variantes: string[]): boolean {
  return grupo.produtos.some((p) => variantes.some((v) => normalizarTexto(p.name).startsWith(v)))
}

// Termo de uma palavra só que aparece apenas como sabor/ingrediente no nome de
// outro produto não é aquele produto: "quinoa" resolvia para pão com quinoa.
function aplicarGuardas(
  base: BaseMavi,
  brutos: GrupoDeTipo[],
  palavras: string[],
  indexados: ProdutoIndexado[],
): GrupoDeTipo[] {
  const palavra = palavras[0]
  const variantes = [...new Set([palavra, palavra.replace(/s$/, '')])].filter((v) => v.length >= 2)
  // "carne moída" e "arroz" são ingrediente; o prato pronto só atende quem o pede.
  if (palavras.every((p) => PALAVRAS_DE_INGREDIENTE.has(p))) {
    brutos = brutos.filter((grupo) => grupo.tipo.id !== 'pratos-prontos')
  }
  if (palavras.length !== 1) {
    // "batata doce" só existe como sabor de bebida láctea.
    return ehFresco(palavra) ? brutos.filter((grupo) => comecaCom(grupo, variantes)) : brutos
  }
  if (ehFresco(palavra)) {
    // "Abacaxi em calda" também abre com a fruta e está no mesmo tipo.
    return brutos
      .filter((grupo) => grupo.tipo.id === TIPO_DOS_FRESCOS)
      .map((grupo) => ({ ...grupo, produtos: grupo.produtos.filter((p) => !EM_CONSERVA.test(p.name)) }))
      .filter((grupo) => comecaCom(grupo, variantes))
  }
  // Vale o núcleo de cada parte do nome do tipo: "ervilha" é "Milho e ervilha",
  // mas "gás" (botijão) não é "Água com gás" nem "queijo" é "Pão de queijo".
  const noNomeDoTipo = (grupo: GrupoDeTipo): boolean =>
    grupo.tipo.nome
      .split(/,| e /)
      .flatMap((parte) => tokensDe(parte.replace(/ (com|de|em|para) .*/, '')))
      .some((token) => variantes.some((v) => token.startsWith(v)))
  const daMarca = base.indexados.filter((indexado) => indexado.marcaNormalizada === palavra)
  if (daMarca.length > 0 && !brutos.some(noNomeDoTipo)) {
    // "skol" é cerveja; "nestle" é de tudo um pouco e não pode virar um item só.
    const dominante = [...base.produtosPorTipo.values()].find(
      ([{ tipo }]) =>
        daMarca.filter((indexado) => indexado.tipo.id === tipo.id).length / daMarca.length >=
        DOMINIO_DA_MARCA,
    )?.[0].tipo
    const produtos = indexados
      .filter((i) => i.marcaNormalizada === palavra && i.tipo.id === dominante?.id)
      .map((i) => i.produto)
    return dominante && produtos.length > 0 ? [{ tipo: dominante, produtos }] : []
  }
  return brutos.filter((grupo) => noNomeDoTipo(grupo) || comecaCom(grupo, variantes))
}

const tokensDoTipo = (tipo: Tipo): Set<string> => new Set(tokensDe(tipo.nome).map(singularizar))

function ordenarPorIntencao(grupos: GrupoDeTipo[], termo: string, restricoes: string[]): GrupoDeTipo[] {
  const palavrasDoTermo = tokensDe(termo).map(singularizar)
  const nota = ({ tipo }: GrupoDeTipo): number => {
    const nome = normalizarTexto(tipo.nome)
    const tokens = tokensDoTipo(tipo)
    const atende = restricoes.length > 0 && restricoes.every((r) => nomeAtendeRestricao(nome, r))
    // "leite" desnatado é o tipo Leite desnatado, não leite em pó desnatado;
    // "agua com gas" é o tipo Água com gás, não a mineral "sem gás".
    return (atende ? 2 : 0) + (palavrasDoTermo.every((palavra) => tokens.has(palavra)) ? 1 : 0)
  }
  return [...grupos].sort((a, b) => nota(b) - nota(a))
}

export function buscarGrupos(
  base: BaseMavi,
  termo: string,
  indexados: ProdutoIndexado[],
  restricoes: string[] = [],
): BuscaDeGrupos {
  const palavras = tokensDe(termo).filter((palavra) => !PALAVRAS_VAZIAS.includes(palavra))
  const produtos = indexados.map((indexado) => indexado.produto)
  for (const tentativa of tentativasDePalavras(base, palavras)) {
    const gruposBrutos = buscarNaLista(tentativa, produtos)
    if (gruposBrutos.length === 0) continue
    const aprovados = aplicarGuardas(base, gruposBrutos, tentativa, indexados)
    return { grupos: ordenarPorIntencao(aprovados, termo, restricoes), gruposBrutos, palavras: tentativa }
  }
  return { grupos: [], gruposBrutos: [], palavras }
}

/**
 * O genérico ("Linguiças 700 g") junta o tipo inteiro. Só serve quando o tipo já
 * diz tudo o que foi pedido; "linguiça toscana" precisa de produto concreto.
 */
export function tipoCobrePedido(
  base: BaseMavi,
  tipo: Tipo,
  palavras: string[],
  restricoes: string[],
): boolean {
  const doTipo = base.produtosPorTipo.get(tipo.id) ?? []
  const nomeDoTipo = normalizarTexto(tipo.nome)
  const restricoesCobertas = restricoes.every(
    (restricao) =>
      (!restricao.startsWith('nao_') && nomeAtendeRestricao(nomeDoTipo, restricao)) ||
      doTipo.every((indexado) => nomeAtendeRestricao(indexado.nomeNormalizado, restricao)),
  )
  if (!restricoesCobertas) return false

  const tokens = tokensDoTipo(tipo)
  // "Escova e fio dental" junta dois produtos: o nome do tipo não prova que o
  // genérico é fio dental. Só serve se todos os produtos dele forem.
  const tipoComposto = /,| e /.test(tipo.nome)
  const coberturaMinima = tipoComposto ? 1 : COBERTURA_DE_PALAVRA_COMUM
  return palavras.map(singularizar).every((palavra) => {
    if (!tipoComposto && tokens.has(palavra)) return true
    // `tokens` inclui o nome do tipo, e aí toda escova "contém" fio dental.
    const comPalavra = doTipo.filter((indexado) => {
      const tokensDoProduto = tipoComposto ? tokensDe(indexado.nomeNormalizado) : indexado.tokens
      return tokensDoProduto.some((t) => singularizar(t) === palavra)
    })
    return comPalavra.length / Math.max(doTipo.length, 1) >= coberturaMinima
  })
}
