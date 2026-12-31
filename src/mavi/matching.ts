import { tamanhosDe, type GrupoDeTipo } from '../busca-lista'
import { idGenerico, rotuloDoTamanho, tamanhoDe } from '../generico'
import type { Product } from '../types'
import {
  ehVarianteNaoPedida,
  lerAtributos,
  nomeAtendeRestricao,
  restricaoConhecida,
  semAtributos,
} from './atributos'
import {
  centavos,
  nomeMercado,
  normalizarTexto,
  ofertasDoProduto,
  produtoDaBase,
  type BaseMavi,
  type ProdutoIndexado,
} from './base'
import { buscarGrupos, tipoCobrePedido, type BuscaDeGrupos } from './busca-grupos'
import type { EstadoItemMavi, ItemParser, OpcaoItem } from './contratos'
import { aplicarSinonimos, ehTermoAmplio } from './vocabulario'

// Matching determinístico em português. O parser entrega termo/atributos; quem
// escolhe produto é este código, sempre a partir da base e com opção de correção.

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

// A base mistura formatos de tamanho ("10kg" no pedido, "10100g" no produto).
// 0 é igual, Infinity é incomparável; a escala é logarítmica para que metade e
// dobro fiquem à mesma distância.
function distanciaDeTamanho(a: string | null, b: string): number {
  const [, valorA, unidadeA] = a?.match(/^([\d.]+)(g|ml|un)$/) ?? []
  const [, valorB, unidadeB] = b.match(/^([\d.]+)(g|ml|un)$/) ?? []
  if (!unidadeA || unidadeA !== unidadeB) return Number.POSITIVE_INFINITY
  return Math.abs(Math.log(Number(valorA) / Number(valorB)))
}

function mesmoTamanho(a: string | null, b: string): boolean {
  if (a === b) return true
  return !b.endsWith('un') && distanciaDeTamanho(a, b) <= Math.log(1 / 0.9)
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
      return { marca: marca.original, termoSemMarca: semMarca }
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

function opcoesPorVariante(
  base: BaseMavi,
  tipoId: string,
  variantes: { restricao: string; rotulo: string }[],
  marca: string | null = null,
): OpcaoItem[] | null {
  const doTipo = (base.produtosPorTipo.get(tipoId) ?? []).filter(
    (indexado) => !marca || indexado.marcaNormalizada === normalizarTexto(marca),
  )
  const opcoes = variantes.flatMap(({ restricao, rotulo }) => {
    const melhor = doTipo
      .filter((i) => nomeAtendeRestricao(i.nomeNormalizado, restricao))
      .filter((i) => menorPreco(base, i.produto.id) !== undefined)
      .sort((a, b) => precoPorUnidade(base, a) - precoPorUnidade(base, b))[0]
    const opcao = melhor && opcaoDoProduto(base, melhor.produto.id, 'alternativa')
    return opcao ? [{ ...opcao, rotulo: `${rotulo} — ${opcao.rotulo}` }] : []
  })
  return opcoes.length > 1 ? opcoes.slice(0, 5) : null
}

function ambiguidadeEssencial(
  base: BaseMavi,
  termo: string,
  restricoes: string[],
  marca: string | null,
): OpcaoItem[] | null {
  if (/\bfraldas?\b/.test(termo) && !restricoes.some((r) => r.startsWith('fralda_'))) {
    const tamanhos = ['p', 'm', 'g', 'xg', 'xxg']
    return opcoesPorVariante(
      base,
      'fraldas-e-bebe',
      tamanhos.map((t) => ({ restricao: `fralda_${t}`, rotulo: `Fralda tamanho ${t.toUpperCase()}` })),
    )
  }
  if (/\bracao\b/.test(termo) && !restricoes.includes('cao') && !restricoes.includes('gato')) {
    // Marca de um bicho só ("ração whiskas") já responde a pergunta: sobra uma
    // variante e não há o que escolher.
    const variantes = [
      { restricao: 'cao', rotulo: 'Ração para cães' },
      { restricao: 'gato', rotulo: 'Ração para gatos' },
    ]
    return opcoesPorVariante(base, 'racao', variantes, marca)
  }
  return null
}

interface BuscaComTamanho extends BuscaDeGrupos {
  tamanhoAtendido: boolean
}

function buscarComTamanho(
  base: BaseMavi,
  termo: string,
  marca: string | null,
  restricoes: string[],
  tamanho: string | null,
): BuscaComTamanho {
  const semFiltroDeTamanho = base.indexados.filter(
    (indexado) =>
      (!marca || indexado.marcaNormalizada === normalizarTexto(marca)) &&
      restricoes.every((r) => nomeAtendeRestricao(indexado.nomeNormalizado, r)),
  )
  const todos = buscarGrupos(base, termo, semFiltroDeTamanho, restricoes)
  if (!tamanho) return { ...todos, tamanhoAtendido: true }

  const doTamanho = semFiltroDeTamanho.filter((indexado) => mesmoTamanho(indexado.tamanho, tamanho))
  const exatos = buscarGrupos(base, termo, doTamanho, restricoes)
  // O tamanho não pode mudar o produto: não há óleo de soja de 500 ml, mas há
  // óleo composto; o certo é o óleo de soja no tamanho mais próximo.
  const principalId = todos.grupos[0]?.tipo.id
  const principal = exatos.grupos.find((grupo) => grupo.tipo.id === principalId)
  if (!principal) return { ...todos, tamanhoAtendido: false }
  const demais = exatos.grupos.filter((grupo) => grupo !== principal)
  return { ...exatos, grupos: [principal, ...demais], tamanhoAtendido: true }
}

function genericoDoGrupo(base: BaseMavi, { tipo, produtos }: GrupoDeTipo, tamanho: string | null) {
  const tamanhos = tamanho
    ? tamanhosDe(produtos)
        .filter((candidato) => Number.isFinite(distanciaDeTamanho(candidato, tamanho)))
        .sort((a, b) => distanciaDeTamanho(a, tamanho) - distanciaDeTamanho(b, tamanho))
    : [escolherTamanhoComparavel(base, produtos)].filter((t): t is string => t !== null)
  return tamanhos
    .map((candidato) => idGenerico(tipo.id, candidato))
    .find((id) => ofertasDoProduto(base, id).length > 0)
}

function concretoDoGrupo(
  base: BaseMavi,
  { produtos }: GrupoDeTipo,
  tamanho: string | null,
  termo: string,
  termoOriginal: string,
  termoDeBusca: string,
): ProdutoIndexado | undefined {
  const todosComOferta = produtos
    .map((produto) => base.indexadoPorId.get(produto.id))
    .filter((i): i is ProdutoIndexado => i !== undefined && menorPreco(base, i.produto.id) !== undefined)
  const comuns = todosComOferta.filter((i) => !ehVarianteNaoPedida(i.nomeNormalizado, termo))
  // Quem pede "sabão em pó" quer o produto com esse nome no rótulo, não o
  // sinônimo que o catálogo usa ("lava-roupas em pó"): nome literal no grupo
  // vence o mapeamento por sinônimo.
  const termoLiteral = normalizarTexto(termoOriginal)
  const literais = comuns.filter((i) => termoLiteral.length >= 3 && i.nomeNormalizado.includes(termoLiteral))
  // Sem nome literal do termo original, vale o do termo já traduzido por
  // sinônimo/grafia ("estrato" -> "extrato de tomate").
  const termoBusca = normalizarTexto(termoDeBusca)
  const literaisDaBusca =
    literais.length > 0
      ? literais
      : comuns.filter((i) => termoBusca.length >= 3 && i.nomeNormalizado.includes(termoBusca))
  const comOferta = literaisDaBusca.length > 0 ? literaisDaBusca : comuns.length > 0 ? comuns : todosComOferta
  if (!tamanho) return comOferta.sort((a, b) => precoPorUnidade(base, a) - precoPorUnidade(base, b))[0]
  // Dentro da tolerância os tamanhos são equivalentes e decide o preço.
  const distanciaUtil = (i: ProdutoIndexado): number =>
    mesmoTamanho(i.tamanho, tamanho) ? 0 : Math.min(distanciaDeTamanho(i.tamanho, tamanho), 1e6)
  return comOferta.sort(
    (a, b) =>
      distanciaUtil(a) - distanciaUtil(b) ||
      (menorPreco(base, a.produto.id) ?? Infinity) - (menorPreco(base, b.produto.id) ?? Infinity),
  )[0]
}

export function resolverItemMatching(base: BaseMavi, item: ItemMatching): ResultadoMatching {
  const termo = aplicarSinonimos(item.termo)
  const { restricoes: doTermo, textoSemNegacao } = lerAtributos(termo)
  const restricoes = [...new Set([...item.restricoes, ...doTermo])]
  const restricoesIgnoradas = restricoes.filter((r) => !restricaoConhecida(r))
  const restricoesValidas = restricoes.filter(restricaoConhecida)
  const tamanho = tamanhoPedido(item)
  // Atributo sai antes da marca: em "heineken zero" sobraria só "zero".
  const termoDeBusca = semAtributos(textoSemNegacao) || textoSemNegacao

  const detectada = detectarMarca(base, termoDeBusca, item.marca)
  const { marca } = detectada
  // Marca deduzida vale primeiro pelo nome do produto. O campo marca engana:
  // Fanta está cadastrada como Coca-Cola e o biscoito Nescau, como Nestlé.
  const peloNome =
    marca && !item.marca ? buscarComTamanho(base, termoDeBusca, null, restricoesValidas, tamanho) : null
  const busca = peloNome?.grupos.length
    ? peloNome
    : buscarComTamanho(base, detectada.termoSemMarca, marca, restricoesValidas, tamanho)

  // O sinônimo não pode esconder o nome que a pessoa usou: se há produto com
  // o termo original no nome ("sabão em pó"), a busca por ele vence a busca
  // pelo termo traduzido ("lava roupas em pó").
  const termoOriginal = normalizarTexto(item.termo)
  let buscaFinal = busca
  // Só termo composto: palavra única é nome/marca e a busca traduzida já tem
  // as guardas de variante ("guaraná 2l" não pode virar o sem açúcar).
  if (termoOriginal.includes(' ') && termoOriginal !== normalizarTexto(termoDeBusca)) {
    const original = buscarComTamanho(base, item.termo, marca, restricoesValidas, tamanho)
    const temLiteral = original.grupos.some((grupo) =>
      grupo.produtos.some((produto) => normalizarTexto(produto.name).includes(termoOriginal)),
    )
    if (temLiteral) buscaFinal = original
  }

  const responder = (estado: EstadoItemMavi, opcoes: OpcaoItem[]): ResultadoMatching => ({
    estado,
    opcoes,
    marcaDetectada: marca,
    restricoesIgnoradas,
  })

  const { grupos, gruposBrutos, palavras, tamanhoAtendido } = buscaFinal
  if (grupos.length === 0 && gruposBrutos.length > 0) {
    const opcoes = opcoesAlternativas(base, gruposBrutos, null)
    return responder({ tipo: 'nao_encontrado', motivo: 'sem_candidato', opcoes }, opcoes)
  }

  // Sem candidato não há o que perguntar: "fralda geriátrica" não é infantil.
  const ambiguas = grupos.length > 0 && ambiguidadeEssencial(base, termo, restricoesValidas, marca)
  if (ambiguas) return responder({ tipo: 'ambiguo', opcoes: ambiguas }, ambiguas)

  if (grupos.length === 0) {
    const semMarca = marca ? buscarGrupos(base, detectada.termoSemMarca, base.indexados).gruposBrutos : []
    const opcoes = opcoesAlternativas(base, semMarca, null)
    const motivo = marca && semMarca.length > 0 ? 'marca_ausente' : 'sem_candidato'
    return responder({ tipo: 'nao_encontrado', motivo, opcoes }, opcoes)
  }

  const grupo = grupos[0]
  // Hiperônimo ("peixe") não escolhe produto específico em silêncio: vira
  // pergunta com as opções reais da categoria.
  if (ehTermoAmplio(item.termo) || ehTermoAmplio(termoDeBusca)) {
    const opcoes = opcoesAlternativas(base, grupos, null)
    if (opcoes.length > 0) return responder({ tipo: 'ambiguo', opcoes }, opcoes)
  }
  // Tamanho trocado também é padrão escolhido pela Mavi e precisa aparecer.
  const semTamanhoPedido = !item.tamanhoEmbalagem || !tamanhoAtendido
  if (!marca && grupo.tipo.generico && tipoCobrePedido(base, grupo.tipo, palavras, restricoesValidas)) {
    const produtoId = genericoDoGrupo(base, grupo, tamanho)
    if (produtoId) {
      return responder(
        { tipo: 'resolvido', produtoId, generico: true, padraoEscolhido: semTamanhoPedido },
        opcoesAlternativas(base, grupos, produtoId),
      )
    }
  }

  const escolhido = concretoDoGrupo(
    base,
    grupo,
    tamanho,
    `${termo} ${restricoesValidas.join(' ').replace(/_/g, ' ')}`,
    item.termo,
    termoDeBusca,
  )
  if (!escolhido) {
    const opcoes = opcoesAlternativas(base, grupos, null)
    return responder({ tipo: 'nao_encontrado', motivo: 'sem_estoque', opcoes }, opcoes)
  }
  const produtoId = escolhido.produto.id
  return responder(
    {
      tipo: 'resolvido',
      produtoId,
      generico: false,
      padraoEscolhido: (!marca && !item.tamanhoEmbalagem) || !tamanhoAtendido,
    },
    opcoesAlternativas(base, grupos, produtoId),
  )
}

export function buscarProdutosMatching(base: BaseMavi, item: ItemMatching, limite = 5): OpcaoItem[] {
  const resultado = resolverItemMatching(base, item)
  if (resultado.estado.tipo === 'resolvido') {
    const { gruposBrutos } = buscarGrupos(base, aplicarSinonimos(item.termo), base.indexados)
    return opcoesAlternativas(base, gruposBrutos, resultado.estado.produtoId, limite)
  }
  return resultado.opcoes.slice(0, limite)
}
