import { buscarNaLista, tamanhosDe, type GrupoDeTipo } from '../busca-lista'
import { idGenerico, rotuloDoTamanho, tamanhoDe } from '../generico'
import type { Product } from '../types'
import {
  centavos,
  nomeMercado,
  normalizarTexto,
  ofertasDoProduto,
  produtoDaBase,
  tokensDe,
  type BaseMavi,
  type ProdutoIndexado,
} from './base'
import type { EstadoItemMavi, ItemParser, OpcaoItem } from './contratos'

// Matching determinístico em português. O parser entrega termo/atributos; quem
// escolhe produto é este código, sempre a partir da base e com opção de correção.

const SINONIMOS: [RegExp, string][] = [
  [/\bbolachas?\b/g, 'biscoito'],
  [/\baipim\b/g, 'mandioca'],
  [/\brefris?\b/g, 'refrigerante'],
  [/\bcatchup\b/g, 'ketchup'],
  [/\bpasta de dente\b/g, 'creme dental'],
  [/\bsabao em po\b/g, 'lava roupas'],
  [/\bdetegente\b/g, 'detergente'],
  [/\barros\b/g, 'arroz'],
  [/\bfejao\b/g, 'feijao'],
  [/\bfrgo\b/g, 'frango'],
  [/\bcachorros?\b/g, 'caes'],
]

const RESTRICOES_CONHECIDAS = new Set([
  'sem_lactose',
  'integral',
  'desnatado',
  'semidesnatado',
  'soluvel',
  'em_po',
  'parboilizado',
  'nao_parboilizado',
  'sem_acucar',
  'sem_alcool',
  'caipira',
  'fatiado',
  'cao',
  'gato',
  'fralda_p',
  'fralda_m',
  'fralda_g',
  'fralda_xg',
  'fralda_xxg',
])

export type ItemMatching = Omit<ItemParser, 'confianca'> & { confianca?: number }

export interface ResultadoMatching {
  estado: EstadoItemMavi
  opcoes: OpcaoItem[]
  marcaDetectada: string | null
  restricoesIgnoradas: string[]
}

const marcasPorBase = new WeakMap<BaseMavi, { normalizada: string; original: string }[]>()

function marcasDaBase(base: BaseMavi) {
  const guardadas = marcasPorBase.get(base)
  if (guardadas) return guardadas
  const mapa = new Map<string, string>()
  for (const { produto, marcaNormalizada } of base.indexados) {
    if (marcaNormalizada.length >= 3 && !mapa.has(marcaNormalizada)) {
      mapa.set(marcaNormalizada, produto.brand)
    }
  }
  const marcas = [...mapa.entries()]
    .map(([normalizada, original]) => ({ normalizada, original }))
    .sort((a, b) => b.normalizada.length - a.normalizada.length)
  marcasPorBase.set(base, marcas)
  return marcas
}

export function aplicarSinonimos(termo: string): string {
  let texto = ` ${normalizarTexto(termo)} `
  for (const [padrao, troca] of SINONIMOS) texto = texto.replace(padrao, troca)
  return texto.trim().replace(/\s+/g, ' ')
}

function distancia(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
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
  let melhor: string | null = null
  let melhorDistancia = limite + 1
  for (const token of base.idsPorToken.keys()) {
    if (Math.abs(token.length - palavra.length) > limite) continue
    // Correção que troca o começo da palavra troca o produto: "frgo" virava
    // "figo" (distância 1) e entrava figo em calda no lugar do frango.
    if (palavra.length >= 4 && token.slice(0, 2) !== palavra.slice(0, 2)) continue
    const d = distancia(palavra, token)
    if (d < melhorDistancia) {
      melhor = token
      melhorDistancia = d
      if (d === 1) break
    }
  }
  return melhor ?? palavra
}

// A base mistura formatos de tamanho ("10kg" no pedido, "10100g" no produto).
// Comparar a string crua fazia o filtro falhar e o item cair noutro produto.
function mesmoTamanho(a: string | null, b: string): boolean {
  if (!a) return false
  if (a === b) return true
  const parse = (t: string) => {
    const m = t.match(/^(\d+(?:[.,]\d+)?)(kg|g|l|ml|un)$/)
    if (!m) return null
    const familia = m[2] === 'kg' || m[2] === 'g' ? 'peso' : m[2] === 'l' || m[2] === 'ml' ? 'volume' : 'un'
    const base = m[2] === 'kg' || m[2] === 'l' ? Number(m[1].replace(',', '.')) * 1000 : Number(m[1].replace(',', '.'))
    return { familia, base }
  }
  const pa = parse(a)
  const pb = parse(b)
  if (!pa || !pb || pa.familia !== pb.familia || pa.familia === 'un' || pa.base === 0 || pb.base === 0) {
    return false
  }
  return Math.abs(pa.base - pb.base) / Math.max(pa.base, pb.base) <= 0.1
}

function tamanhoPedido(item: ItemMatching): string | null {
  if (item.tamanhoEmbalagem) {
    return tamanhoDe({
      name: '',
      quantity: item.tamanhoEmbalagem.valor,
      quantityUnit: item.tamanhoEmbalagem.unidade,
    })
  }
  if (item.unidadeCompra === 'duzia') return '12un'
  return null
}

function nomeCasaRestricao(indexado: ProdutoIndexado, restricao: string): boolean {
  const nome = indexado.nomeNormalizado
  switch (restricao) {
    case 'sem_lactose':
      return /\b(sem|zero) lactose\b/.test(nome)
    case 'integral':
      return /\bintegral\b/.test(nome)
    case 'desnatado':
      return /\bdesnatado\b/.test(nome) && !/\bsemi ?desnatado\b/.test(nome)
    case 'semidesnatado':
      return /\bsemi ?desnatado\b/.test(nome)
    case 'soluvel':
      return /\bsoluvel\b/.test(nome)
    case 'em_po':
      return indexado.tipo.id === 'cafe-em-po' || /\bem po\b/.test(nome)
    case 'parboilizado':
      return /\bparboilizado\b/.test(nome)
    case 'nao_parboilizado':
      return !/\bparboilizado\b/.test(nome)
    case 'sem_acucar':
      return /\b(sem|zero) acucar\b/.test(nome)
    case 'sem_alcool':
      return /\b(sem|zero) alcool\b/.test(nome)
    case 'caipira':
      return /\bcaipira\b/.test(nome)
    case 'fatiado':
      return /\bfatiado\b/.test(nome)
    case 'cao':
      return /\b(caes|cao|cachorros?)\b/.test(nome)
    case 'gato':
      return /\bgatos?\b/.test(nome)
    default:
      if (restricao.startsWith('fralda_')) {
        const tamanho = restricao.replace('fralda_', '')
        return tokensDe(nome).includes(tamanho)
      }
      return true
  }
}

function restricoesDoTermo(termo: string, atuais: string[]): string[] {
  const texto = normalizarTexto(termo)
  const achadas = new Set(atuais)
  if (/\b(sem|zero) lactose\b/.test(texto)) achadas.add('sem_lactose')
  if (/\bsemi ?desnatado\b/.test(texto)) achadas.add('semidesnatado')
  else if (/\bdesnatado\b/.test(texto)) achadas.add('desnatado')
  if (/\bintegral\b/.test(texto)) achadas.add('integral')
  if (/\bsoluvel\b/.test(texto)) achadas.add('soluvel')
  if (/\b(sem|zero) acucar\b/.test(texto)) achadas.add('sem_acucar')
  if (/\b(sem|zero) alcool\b/.test(texto)) achadas.add('sem_alcool')
  if (/\bcaipira\b/.test(texto)) achadas.add('caipira')
  if (/\bfatiado\b/.test(texto)) achadas.add('fatiado')
  if (/\bracao\b/.test(texto) && /\b(caes|cao|cachorros?)\b/.test(texto)) achadas.add('cao')
  if (/\bracao\b/.test(texto) && /\bgatos?\b/.test(texto)) achadas.add('gato')
  if (/\bfraldas?\b/.test(texto)) {
    const tamanho = tokensDe(texto).find((t) => ['p', 'm', 'g', 'xg', 'xxg'].includes(t))
    if (tamanho) achadas.add(`fralda_${tamanho}`)
  }
  return [...achadas]
}

function detectarMarca(base: BaseMavi, termo: string, marcaPedida: string | null) {
  if (marcaPedida) return { marca: marcaPedida, termoSemMarca: termo }
  const texto = ` ${normalizarTexto(termo)} `
  for (const marca of marcasDaBase(base)) {
    if (texto.includes(` ${marca.normalizada} `)) {
      const semMarca = texto.replace(` ${marca.normalizada} `, ' ').trim()
      // Quando a marca é o nome inteiro do produto ("coca cola", "nescau"),
      // tirar a marca apaga o termo e a busca morre: a marca fica no termo.
      if (semMarca.replace(/\b(de|da|do|das|dos)\b/g, '').trim().length < 2) {
        return { marca: null, termoSemMarca: termo }
      }
      return {
        marca: marca.original,
        termoSemMarca: semMarca,
      }
    }
  }
  return { marca: null, termoSemMarca: termo }
}

function rotuloTamanhoProduto(produto: Product): string {
  const tamanho = tamanhoDe(produto)
  return tamanho ? rotuloDoTamanho(tamanho) : produto.unit
}

export function opcaoDoProduto(
  base: BaseMavi,
  produtoId: string,
  motivo: OpcaoItem['motivo'],
  agora = new Date(),
): OpcaoItem | null {
  const produto = produtoDaBase(base, produtoId)
  if (!produto) return null
  const oferta = ofertasDoProduto(base, produtoId)[0]
  void agora
  return {
    produtoId,
    rotulo: produto.name,
    marca: produto.brand,
    tamanhoRotulo: rotuloTamanhoProduto(produto),
    menorPrecoCentavos: oferta ? centavos(oferta.price) : null,
    mercadoMenorPreco: oferta ? nomeMercado(base, oferta.marketId) : null,
    fonteMenorPreco: oferta?.source ?? null,
    coletadoEm: oferta?.collectedAt ?? null,
    motivo,
  }
}

function menorPreco(base: BaseMavi, produtoId: string): number | undefined {
  return ofertasDoProduto(base, produtoId)[0]?.price
}

function precoPorUnidade(base: BaseMavi, indexado: ProdutoIndexado): number {
  const preco = menorPreco(base, indexado.produto.id)
  if (preco === undefined) return Number.POSITIVE_INFINITY
  const tamanho = indexado.tamanho ? parseFloat(indexado.tamanho) : 0
  return tamanho > 0 ? preco / tamanho : preco
}

function escolherTamanhoComparavel(base: BaseMavi, produtos: Product[]): string | null {
  const candidatos = tamanhosDe(produtos)
  let melhor: string | null = null
  let melhorNota = -1
  for (const tamanho of candidatos) {
    const doTamanho = produtos.filter((p) => tamanhoDe(p) === tamanho)
    const mercados = new Set(doTamanho.flatMap((p) => ofertasDoProduto(base, p.id).map((o) => o.marketId)))
      .size
    const nota = mercados * 1000 + doTamanho.length
    if (nota > melhorNota) {
      melhor = tamanho
      melhorNota = nota
    }
  }
  return melhor
}

function opcoesAlternativas(
  base: BaseMavi,
  grupos: GrupoDeTipo[],
  atualId: string | null,
  limite = 5,
): OpcaoItem[] {
  const opcoes: OpcaoItem[] = []
  const vistos = new Set<string>()
  const adicionar = (produtoId: string, motivo: OpcaoItem['motivo']) => {
    if (opcoes.length >= limite || vistos.has(produtoId)) return
    const opcao = opcaoDoProduto(base, produtoId, motivo)
    if (!opcao || opcao.menorPrecoCentavos === null) return
    vistos.add(produtoId)
    opcoes.push(opcao)
  }

  if (atualId) adicionar(atualId, 'padrao_barato')
  for (const grupo of grupos) {
    if (grupo.tipo.generico) {
      const tamanho = escolherTamanhoComparavel(base, grupo.produtos)
      if (tamanho) adicionar(idGenerico(grupo.tipo.id, tamanho), 'alternativa')
    }
    const concretos = grupo.produtos
      .filter((p) => menorPreco(base, p.id) !== undefined)
      .sort((a, b) => (menorPreco(base, a.id) ?? Infinity) - (menorPreco(base, b.id) ?? Infinity))
    for (const produto of concretos.slice(0, 3)) adicionar(produto.id, 'alternativa')
    if (opcoes.length >= limite) break
  }
  return opcoes
}

const PALAVRAS_VAZIAS = ['de', 'da', 'do', 'das', 'dos', 'para', 'com', 'pra', 'pro', 'tamanho']

function gruposParaTermo(base: BaseMavi, termo: string, produtos: Product[]): GrupoDeTipo[] {
  const palavras = tokensDe(termo).filter((p) => !PALAVRAS_VAZIAS.includes(p))
  if (palavras.length === 0) return []
  let grupos = buscarNaLista(palavras, produtos)
  if (grupos.length === 0) {
    const corrigidas = palavras.map((p) => corrigirPalavra(base, p))
    if (corrigidas.join(' ') !== palavras.join(' ')) grupos = buscarNaLista(corrigidas, produtos)
  }
  return grupos
}

function ambiguidadeEssencial(
  base: BaseMavi,
  item: ItemMatching,
  restricoes: string[],
  grupos: GrupoDeTipo[],
): OpcaoItem[] | null {
  const termo = normalizarTexto(item.termo)
  if (/\bfraldas?\b/.test(termo) && !restricoes.some((r) => r.startsWith('fralda_'))) {
    const opcoes: OpcaoItem[] = []
    for (const tamanho of ['p', 'm', 'g', 'xg', 'xxg']) {
      const candidatos = base.indexados.filter(
        (i) => i.tipo.id === 'fraldas-e-bebe' && tokensDe(i.nomeNormalizado).includes(tamanho),
      )
      const melhor = candidatos
        .filter((i) => menorPreco(base, i.produto.id) !== undefined)
        .sort((a, b) => precoPorUnidade(base, a) - precoPorUnidade(base, b))[0]
      if (melhor) {
        const opcao = opcaoDoProduto(base, melhor.produto.id, 'alternativa')
        if (opcao)
          opcoes.push({ ...opcao, rotulo: `Fralda tamanho ${tamanho.toUpperCase()} — ${opcao.rotulo}` })
      }
    }
    return opcoes.length > 1 ? opcoes.slice(0, 5) : null
  }

  if (/\bracao\b/.test(termo) && !restricoes.includes('cao') && !restricoes.includes('gato')) {
    const opcoes: OpcaoItem[] = []
    for (const [restricao, rotulo] of [
      ['cao', 'Ração para cães'],
      ['gato', 'Ração para gatos'],
    ] as const) {
      const candidatos = base.indexados.filter(
        (i) => i.tipo.id === 'racao' && nomeCasaRestricao(i, restricao),
      )
      const melhor = candidatos
        .filter((i) => menorPreco(base, i.produto.id) !== undefined)
        .sort((a, b) => precoPorUnidade(base, a) - precoPorUnidade(base, b))[0]
      if (melhor) {
        const opcao = opcaoDoProduto(base, melhor.produto.id, 'alternativa')
        if (opcao) opcoes.push({ ...opcao, rotulo: `${rotulo} — ${opcao.rotulo}` })
      }
    }
    return opcoes.length > 1 ? opcoes : null
  }

  void grupos
  return null
}

export function resolverItemMatching(base: BaseMavi, item: ItemMatching): ResultadoMatching {
  const termoComSinonimo = aplicarSinonimos(item.termo)
  const restricoes = restricoesDoTermo(termoComSinonimo, item.restricoes)
  const restricoesIgnoradas = restricoes.filter((r) => !RESTRICOES_CONHECIDAS.has(r))
  const restricoesValidas = restricoes.filter((r) => RESTRICOES_CONHECIDAS.has(r))
  const { marca, termoSemMarca } = detectarMarca(base, termoComSinonimo, item.marca)
  const tamanho = tamanhoPedido(item)

  const filtrar = (incluirTamanho: boolean) =>
    base.indexados.filter((indexado) => {
      if (marca && indexado.marcaNormalizada !== normalizarTexto(marca)) return false
      if (incluirTamanho && tamanho && !mesmoTamanho(indexado.tamanho, tamanho)) return false
      return restricoesValidas.every((r) => nomeCasaRestricao(indexado, r))
    })

  // Termo de uma palavra só que só aparece como sabor/ingrediente no nome de
  // outro produto não é aquele produto: "banana" resolvia para iogurte de
  // banana e "quinoa" para pão com quinoa, sem avisar. A guarda vale nas duas
  // tentativas (com e sem tamanho): "600g de presunto" só casava a lasanha
  // de 600g no filtro com tamanho, e a resposta certa estava na sem tamanho.
  const palavrasDoTermo = tokensDe(termoSemMarca).filter((p) => !PALAVRAS_VAZIAS.includes(p))
  const aplicarGuarda = (candidatos: GrupoDeTipo[]): GrupoDeTipo[] => {
    if (candidatos.length === 0 || palavrasDoTermo.length !== 1) return candidatos
    const token = palavrasDoTermo[0]
    const variantes = [...new Set([token, token.replace(/s$/, '')])].filter((v) => v.length >= 2)
    return candidatos.filter((grupo) =>
      variantes.some(
        (v) =>
          normalizarTexto(grupo.tipo.nome).includes(v) ||
          grupo.produtos.some((p) => normalizarTexto(p.name).startsWith(v)),
      ),
    )
  }

  let gruposBrutos = gruposParaTermo(base, termoSemMarca, filtrar(true).map((i) => i.produto))
  let grupos = aplicarGuarda(gruposBrutos)
  if (grupos.length === 0 && tamanho) {
    // A base não tem o tamanho pedido (não existe ovo de 12un, leite de 2l):
    // tenta de novo sem o tamanho em vez de desistir do item.
    gruposBrutos = gruposParaTermo(base, termoSemMarca, filtrar(false).map((i) => i.produto))
    grupos = aplicarGuarda(gruposBrutos)
  }
  if (grupos.length === 0 && gruposBrutos.length > 0 && palavrasDoTermo.length === 1) {
    const opcoes = opcoesAlternativas(base, gruposBrutos, null)
    return {
      estado: { tipo: 'nao_encontrado', motivo: 'sem_candidato', opcoes },
      opcoes,
      marcaDetectada: marca,
      restricoesIgnoradas,
    }
  }

  const ambiguas = ambiguidadeEssencial(base, { ...item, termo: termoComSinonimo }, restricoesValidas, grupos)
  if (ambiguas) {
    return {
      estado: { tipo: 'ambiguo', opcoes: ambiguas },
      opcoes: ambiguas,
      marcaDetectada: marca,
      restricoesIgnoradas,
    }
  }

  if (grupos.length === 0) {
    const gruposSemMarca = marca ? gruposParaTermo(base, termoSemMarca, base.produtos) : []
    const opcoes = opcoesAlternativas(base, gruposSemMarca, null)
    return {
      estado: {
        tipo: 'nao_encontrado',
        motivo: marca && gruposSemMarca.length > 0 ? 'marca_ausente' : 'sem_candidato',
        opcoes,
      },
      opcoes,
      marcaDetectada: marca,
      restricoesIgnoradas,
    }
  }

  const grupo = grupos[0]
  const atributoNaoCodificado = restricoesValidas.some(
    (r) =>
      r.startsWith('fralda_') ||
      r === 'cao' ||
      r === 'gato' ||
      r === 'sem_acucar' ||
      r === 'sem_alcool' ||
      r === 'caipira' ||
      r === 'fatiado',
  )

  if (!marca && grupo.tipo.generico && !atributoNaoCodificado) {
    const tamanhoEscolhido = tamanho ?? escolherTamanhoComparavel(base, grupo.produtos)
    if (tamanhoEscolhido) {
      const produtoId = idGenerico(grupo.tipo.id, tamanhoEscolhido)
      if (ofertasDoProduto(base, produtoId).length > 0) {
        const opcoes = opcoesAlternativas(base, grupos, produtoId)
        return {
          estado: {
            tipo: 'resolvido',
            produtoId,
            generico: true,
            padraoEscolhido: !item.tamanhoEmbalagem,
          },
          opcoes,
          marcaDetectada: marca,
          restricoesIgnoradas,
        }
      }
    }
  }

  const candidatos = grupo.produtos
    .map((produto) => base.indexadoPorId.get(produto.id))
    .filter((i): i is ProdutoIndexado => Boolean(i))
  const comOferta = candidatos.filter((i) => menorPreco(base, i.produto.id) !== undefined)
  if (comOferta.length === 0) {
    const opcoes = opcoesAlternativas(base, grupos, null)
    return {
      estado: { tipo: 'nao_encontrado', motivo: 'sem_estoque', opcoes },
      opcoes,
      marcaDetectada: marca,
      restricoesIgnoradas,
    }
  }

  const escolhido = [...comOferta].sort((a, b) =>
    tamanho
      ? (menorPreco(base, a.produto.id) ?? Infinity) - (menorPreco(base, b.produto.id) ?? Infinity)
      : precoPorUnidade(base, a) - precoPorUnidade(base, b),
  )[0]
  const opcoes = opcoesAlternativas(base, grupos, escolhido.produto.id)
  return {
    estado: {
      tipo: 'resolvido',
      produtoId: escolhido.produto.id,
      generico: false,
      padraoEscolhido: !marca && !item.tamanhoEmbalagem,
    },
    opcoes,
    marcaDetectada: marca,
    restricoesIgnoradas,
  }
}

export function buscarProdutosMatching(base: BaseMavi, item: ItemMatching, limite = 5): OpcaoItem[] {
  const resultado = resolverItemMatching(base, item)
  if (resultado.estado.tipo === 'resolvido') {
    return opcoesAlternativas(
      base,
      gruposParaTermo(base, aplicarSinonimos(item.termo), base.produtos),
      resultado.estado.produtoId,
      limite,
    )
  }
  return resultado.opcoes.slice(0, limite)
}
