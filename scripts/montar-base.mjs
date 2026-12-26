/**
 * Junta o que o varrer-catalogo coletou em dados/catalogo/ e gera a base do site:
 *   src/data/products.json, prices.json, coletas.json (data da coleta de cada mercado)
 *   e ean-produtos.json (id do site -> EAN, so pro leitor de codigo)
 *   historico/*.json (precos dos ultimos 30 dias, so as mudancas, em 32 partes: ver lib/historico.mjs)
 *   dados/casamentos-por-nome.json (pares do segundo passe, pra conferir)
 *   dados/fusoes.json (log das fusoes do terceiro passe) e src/data/fusoes.json (apelidos
 *   id antigo -> id novo e EAN antigo -> id novo, pra URL antiga continuar abrindo)
 *
 * O mesmo produto e' casado entre mercados pelo codigo de barras. Quem fica sem par ganha um segundo
 * passe por marca + tamanho + nome (lib/casar-por-nome.mjs). So entra produto com estoque em 2+ mercados,
 * e a oferta que nao e' a mesma embalagem (pacote x unidade) sai (lib/qualidade.mjs).
 *
 * Terceiro passe (lib/fundir.mjs): produtos duplicados DENTRO da base — mesmo produto com ids
 * diferentes — fundem num so: modo (a) roda o matcher sobre todos os produtos, modo (c) agrupa
 * por (nome, marca, tamanho do registro). O portao de contradicao (sem/com, embalagem, pacote,
 * sabor) vive dentro do matcher, e a lista manual de excecoes fica em dados/nao-fundir.json.
 * O historico dos perdedores migra pro vencedor antes de registrarColeta.
 *
 * --simular roda tudo, mostra o relatorio de fusoes e sai sem gravar nada.
 * --forcar grava assim mesmo (base incompleta ou mais de 150 fusoes).
 *
 * Se algum mercado vier vazio ou a base encolher demais, nao grava nada e sai com erro
 * (--forcar grava assim mesmo).
 *
 * Formato compacto, porque sao milhares de linhas (src/data.ts expande):
 *   produto { id, n nome, b marca, q quantidade, u unidade, t tamanho, c categoria, s subcategoria, i foto, d descricao }
 *   preco   { p produto, m mercado, v preco, a estoque 0/1, l link, k categoria no mercado, n nome na loja }
 *           so quando o mercado publica preco de clube (menor que v): vc preco de clube, cl nome do clube,
 *           cc condicao (limite, quantidade minima), cf ultimo dia de validade
 */

import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { casarOrfaos, marcaPeloNome, marcasConhecidas, saborEmSubconjunto, tamanhoBase, tamanhoExplicito } from './lib/casar-por-nome.mjs'
import { categoriaDe, subcategoriaDe } from './lib/categorias.mjs'
import { eMelhor, escolherSobrevivente, fundirOfertas, gruposDoMatcher, gruposEstritos } from './lib/fundir.mjs'
import { montarIndiceBusca, validarIndiceBusca } from './lib/indice-busca.mjs'
import {
  diaDeBrasilia,
  esquecerMercados,
  gravarHistorico,
  lerHistorico,
  manterProdutos,
  migrarFusoes,
  podarHistorico,
  registrarColeta,
  ultimoDia,
} from './lib/historico.mjs'
import { arquivoVencido, lerArquivoDoCatalogo } from './lib/leitura.mjs'
import { ehIdProprio } from './lib/mercafacil.mjs'
import { MERCADOS, ORDEM_DOS_MERCADOS } from './lib/mercados.mjs'
import { ARQUIVO as ARQUIVO_DO_MUFFATAO, casarMuffatao, itensDoCatalogo, lerArquivo } from './lib/muffatao.mjs'
import { camposDoClube } from './lib/clube.mjs'
import { aplicarEncartes } from './lib/encartes.mjs'
import { mercadosCompativeis, problemasDaColeta } from './lib/qualidade.mjs'
import { gravarAtomico, publicarArquivos } from './lib/publicacao.mjs'
import { tamanhoDoNome } from './lib/tamanho.mjs'
import { limparNome, slug } from './lib/texto.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const CATALOGO = join(RAIZ, 'dados/catalogo')

async function lerCatalogos() {
  const porEan = new Map() // ean -> { mercado -> item }
  const lidos = {}
  const coletas = {} // mercado -> coleta mais recente
  const agora = new Date()
  // o Muffatão tem leitura própria e entra depois, com a base dos outros pronta
  for (const mercado of ORDEM_DOS_MERCADOS.filter((m) => !MERCADOS[m].leituraPropria)) {
    const arquivos = await readdir(join(CATALOGO, mercado)).catch(() => [])
    lidos[mercado] = 0
    let ruins = 0
    let frescos = 0 // coletados hoje
    let herdados = 0 // ultima coleta boa (cache do Actions), ainda na validade
    let vencidos = 0
    for (const arquivo of arquivos.filter((a) => a.endsWith('.json'))) {
      let lido
      try {
        lido = lerArquivoDoCatalogo(await readFile(join(CATALOGO, mercado, arquivo), 'utf8'))
      } catch (erro) {
        ruins++
        console.warn(`  aviso: ${mercado}/${arquivo} ignorado: ${erro.message}`)
        continue
      }
      const { itens, coletadoEm, descartados: invalidos } = lido
      // passou da validade (ou sem data): nao entra na base
      if (arquivoVencido(coletadoEm, agora)) {
        vencidos++
        console.warn(`  aviso: ${mercado}/${arquivo} vencido (coletado em ${coletadoEm ?? 'data desconhecida'})`)
        continue
      }
      if (diaDeBrasilia(coletadoEm) === diaDeBrasilia(agora)) frescos++
      else herdados++
      if (invalidos > 0) console.warn(`  aviso: ${mercado}/${arquivo}: ${invalidos} itens invalidos descartados`)
      if (itens.length > 0 && coletadoEm && !(coletas[mercado] >= coletadoEm)) coletas[mercado] = coletadoEm
      for (const item of itens) {
        // semEan: vendido por kg, so o montar-carnes usa
        if (!(item.preco > 0) || item.semEan) continue
        // loja escolhida por canal ou simulacao: so o que ela vende (arquivo herdado pode ter preco de outra)
        if ((MERCADOS[mercado].canais || MERCADOS[mercado].simulacao) && !item.disponivel) continue
        const ofertas = porEan.get(item.ean) ?? {}
        if (eMelhor(item, ofertas[mercado])) ofertas[mercado] = item
        porEan.set(item.ean, ofertas)
        lidos[mercado]++
      }
    }
    console.log(`${mercado}: ${arquivos.length} arquivos (${frescos} frescos de hoje, ${herdados} herdados, ${vencidos} vencidos ignorados), ${ruins} ilegiveis, ${lidos[mercado]} itens`)
  }
  return { porEan, lidos, coletas }
}

const idDoProduto = (nome, ean) => `${slug(nome)}-${createHash('sha1').update(ean).digest('hex').slice(0, 6)}`

function linkSemDominio(link, mercado) {
  const { site } = MERCADOS[mercado]
  return link && site && link.startsWith(site) ? link.slice(site.length) : link
}

const { porEan, lidos, coletas } = await lerCatalogos()
console.log('itens lidos por mercado:', lidos)

const hojeEmBrasilia = diaDeBrasilia(new Date())

// preco de clube que so sai no encarte. Arquivo ausente ou estragado so avisa: o preco normal segue
const clubesDeEncarte = Object.fromEntries(
  ORDEM_DOS_MERCADOS.filter((m) => MERCADOS[m].clubeNoEncarte).map((m) => [m, MERCADOS[m].clubeNoEncarte]),
)
try {
  const dados = JSON.parse(await readFile(join(RAIZ, 'dados/encartes-clube.json'), 'utf8'))
  const { contagem, avisos } = aplicarEncartes(porEan, dados, clubesDeEncarte, hojeEmBrasilia)
  console.log('precos de clube vindos de encarte:', contagem)
  for (const aviso of avisos) console.warn(`::warning title=Clube no encarte::${aviso}`)
} catch (erro) {
  console.warn(`::warning title=Clube no encarte::dados/encartes-clube.json nao foi usado: ${erro.message}`)
}

const produtos = []
const precos = []
const eanPorProduto = {}
const precosPorMercado = {}
const ofertasPorProduto = new Map() // id -> { mercado -> item } (o 3o passe funde a partir daqui)
const eanPorId = new Map() // id -> ean (ou id proprio de loja sem codigo de barras)
let descartados = 0

// Devolve o id do produto, ou null se nao sobrou estoque em 2+ mercados com a mesma embalagem.
// idForcado: o 3o passe grava o produto fundido com o id do vencedor, nao o calculado.
function adicionarProduto(ean, ofertas, idForcado) {
  const mercados = mercadosCompativeis(ofertas, ORDEM_DOS_MERCADOS)
  if (mercados.filter((m) => ofertas[m].disponivel).length < 2) {
    descartados++
    return null
  }
  const base = ofertas[mercados[0]]
  const nome = limparNome(base.nome)
  const tamanho = tamanhoDoNome(nome, base.medida)
  const id = idForcado ?? idDoProduto(nome, ean)
  // foto do produto: a da oferta que dá o nome a ele (Muffato primeiro, pela ORDEM_DOS_MERCADOS);
  // se ela não tiver foto, a primeira oferta que tiver. Sem foto em nenhuma, o site mostra o emoji.
  const imagem = mercados.map((m) => ofertas[m].imagem).find(Boolean) ?? null
  // descrição do catálogo (texto do mercado, não ficha técnica); só a da oferta-base
  const descricao = base.descricao ?? null

  produtos.push({
    id,
    n: nome,
    b: base.marca ? limparNome(base.marca) : null,
    q: tamanho.quantidade,
    u: tamanho.unidade,
    t: tamanho.texto,
    c: categoriaDe(base.caminho),
    s: subcategoriaDe(base.caminho),
    ...(imagem ? { i: imagem } : {}),
    ...(descricao ? { d: descricao } : {}),
  })
  // id proprio de loja sem codigo de barras (Mercafacil) nao serve pro leitor de codigo
  if (!ehIdProprio(ean)) eanPorProduto[id] = ean
  ofertasPorProduto.set(id, ofertas)
  eanPorId.set(id, ean)

  for (const mercado of mercados) adicionarPreco(id, nome, mercado, ofertas[mercado])
  return id
}

function adicionarPreco(id, nomeDoProduto, mercado, oferta) {
  const nomeNaLoja = limparNome(oferta.nome)
  precos.push({
    p: id,
    m: mercado,
    v: oferta.preco,
    a: oferta.disponivel ? 1 : 0,
    l: linkSemDominio(oferta.link, mercado),
    k: oferta.caminho,
    n: nomeNaLoja !== nomeDoProduto ? nomeNaLoja : undefined,
    // loja lida aos poucos (Muffatão): cada preço tem a sua data
    ...(oferta.lidoEm ? { d: oferta.lidoEm } : {}),
    ...camposDoClube(oferta, MERCADOS[mercado].clube, hojeEmBrasilia),
  })
  precosPorMercado[mercado] = (precosPorMercado[mercado] ?? 0) + 1
}

// Tira o produto da base (o 3o passe usa pra remover os originais antes de gravar o fundido).
function removerProduto(id) {
  const i = produtos.findIndex((p) => p.id === id)
  if (i >= 0) produtos.splice(i, 1)
  for (let j = precos.length - 1; j >= 0; j--) {
    if (precos[j].p === id) {
      precosPorMercado[precos[j].m]--
      precos.splice(j, 1)
    }
  }
  delete eanPorProduto[id]
  ofertasPorProduto.delete(id)
  eanPorId.delete(id)
}

// Tamanho do registro em unidade-base, só quando o nome traz um tamanho escrito —
// assim o fallback de tamanhoDoNome ("por kg", "1 un") não envenena o portão do 2o passe.
function tamanhoDoRegistro(nome, medida) {
  if (!tamanhoExplicito(nome)) return null
  const tamanho = tamanhoDoNome(nome, medida)
  return tamanhoBase(tamanho.quantidade, tamanho.unidade)
}

// marcas dos mercados com codigo de barras: as lojas Mercafacil mandam o fabricante no campo marca
// (ver marcaPeloNome), entao a marca delas e' reconstruida pelo nome antes do 2o passe
const marcaConhecida = marcasConhecidas(
  [...porEan].flatMap(([ean, ofertas]) => (ehIdProprio(ean) ? [] : Object.values(ofertas).map((o) => o.marca))),
)

// 1o passe: mesmo EAN em 2+ mercados
const semPar = []
for (const [ean, ofertas] of porEan) {
  const mercados = ORDEM_DOS_MERCADOS.filter((m) => ofertas[m])
  if (mercados.length >= 2) adicionarProduto(ean, ofertas)
  else if (mercados.length === 1) {
    const { nome, marca, medida } = ofertas[mercados[0]]
    const marcaDoCasamento = ehIdProprio(ean) ? marcaPeloNome(nome, marca, marcaConhecida) : marca
    semPar.push({ mercado: mercados[0], ean, nome, marca: marcaDoCasamento, medida, tamanho: tamanhoDoRegistro(nome, medida) })
  }
}
const casadosPorEan = produtos.length

// 2o passe: quem ficou sozinho, por marca + tamanho + nome
const casamentosPorNome = []
for (const grupo of casarOrfaos(semPar)) {
  const ofertas = Object.fromEntries(grupo.map((g) => [g.mercado, porEan.get(g.ean)[g.mercado]]))
  const primeiro = grupo.find((g) => g.mercado === ORDEM_DOS_MERCADOS.find((m) => ofertas[m]))
  const produto = adicionarProduto(primeiro.ean, ofertas)
  if (!produto) continue
  casamentosPorNome.push({ produto, itens: grupo.map(({ mercado, ean, nome }) => ({ mercado, ean, nome })) })
}

const casadosPorNome = casamentosPorNome.length

// 3o passe: produtos duplicados DENTRO da base — mesmo produto com ids diferentes.
// Modo (a) roda o matcher sobre todos os produtos; modo (c) agrupa o que sobrou por
// (nome, marca, tamanho do registro). O modo (b) — órfãos para produtos existentes —
// fica para depois que (a) e (c) estiverem estáveis.
const naoFundir = await readFile(join(RAIZ, 'dados/nao-fundir.json'), 'utf8').then(
  (texto) => JSON.parse(texto),
  () => [],
)
const eanParaId = new Map([...eanPorId].map(([id, ean]) => [ean, id]))
const paresProibidos = new Set(
  naoFundir.map(([x, y]) => [eanParaId.get(x) ?? x, eanParaId.get(y) ?? y].sort().join('\u0000')),
)
const proibidoFundir = (a, b) => paresProibidos.has([a, b].sort().join('\u0000'))

const fusoes = []
const produtosFundidos = new Set()

function aplicarFusao(ids, motivo) {
  const vencedor = escolherSobrevivente(ids, (id) => Object.hasOwn(eanPorProduto, id))
  const perdedores = ids.filter((id) => id !== vencedor)
  if (perdedores.some((p) => proibidoFundir(vencedor, p))) {
    console.warn(`  aviso: fusão ${ids.join(' + ')} bloqueada por dados/nao-fundir.json`)
    return null
  }
  // união das ofertas por mercado, resolvendo o compartilhado por eMelhor
  let ofertas = { ...ofertasPorProduto.get(vencedor) }
  for (const perdedor of perdedores) ofertas = fundirOfertas(ofertas, ofertasPorProduto.get(perdedor))
  // guarda: a fusão tem que continuar valendo (2+ mercados com estoque); roda antes de
  // tirar os originais — adicionarProduto repete a mesma conta, então null não acontece
  if (mercadosCompativeis(ofertas, ORDEM_DOS_MERCADOS).filter((m) => ofertas[m].disponivel).length < 2) {
    console.warn(`  aviso: fusão ${ids.join(' + ')} descartada (não sobram 2+ mercados)`)
    return null
  }
  const produtosOriginais = ids.map((id) => produtos.find((p) => p.id === id))
  const mercadosAntes = Object.fromEntries(
    ids.map((id) => [id, [...new Set(precos.filter((pr) => pr.p === id && pr.a === 1).map((pr) => pr.m))]]),
  )
  const valoresPorMercado = {}
  for (const id of ids) {
    for (const preco of precos.filter((pr) => pr.p === id)) {
      ;(valoresPorMercado[preco.m] ??= new Set()).add(preco.v)
    }
  }
  const valoresDiferentes = Object.entries(valoresPorMercado)
    .filter(([, valores]) => valores.size > 1)
    .map(([mercado, valores]) => ({ mercado, valores: [...valores].sort((a, b) => a - b) }))
  const revisar = []
  if (ids.filter((id) => Object.hasOwn(eanPorProduto, id)).length >= 2) revisar.push('ean-ean')
  for (let i = 0; i < produtosOriginais.length; i++) {
    for (let j = i + 1; j < produtosOriginais.length; j++) {
      if (saborEmSubconjunto(produtosOriginais[i].n, produtosOriginais[j].n)) revisar.push('sabor-subconjunto')
    }
  }
  if (valoresDiferentes.some(({ valores }) => valores.at(-1) / valores[0] >= 1.5)) revisar.push('spread')
  const eanVencedor = eanPorId.get(vencedor)
  const eansOriginais = new Map(ids.map((id) => [id, eanPorId.get(id)]))
  for (const id of ids) removerProduto(id)
  const novoId = adicionarProduto(eanVencedor, ofertas, vencedor)
  if (!novoId) throw new Error(`fusão ${ids.join(' + ')} falhou ao gravar o produto fundido`)
  const fusao = {
    vencedor,
    perdedores: perdedores.map((id) => ({ id, ean: eansOriginais.get(id) ?? null })),
    mercadosAntes,
    mercadosDepois: [...new Set(precos.filter((pr) => pr.p === vencedor && pr.a === 1).map((pr) => pr.m))],
    motivo,
    valoresDiferentes,
    revisar: [...new Set(revisar)],
  }
  fusoes.push(fusao)
  for (const id of ids) produtosFundidos.add(id)
  return fusao
}

// modo (a): um item por produto x mercado com estoque, com o tamanho do registro
const precosComEstoque = new Map()
for (const preco of precos) {
  if (!preco.a) continue
  if (!precosComEstoque.has(preco.p)) precosComEstoque.set(preco.p, [])
  precosComEstoque.get(preco.p).push(preco.m)
}
const itensTerceiroPasse = []
for (const produto of produtos) {
  for (const mercado of precosComEstoque.get(produto.id) ?? []) {
    itensTerceiroPasse.push({
      mercado,
      id: produto.id,
      nome: produto.n,
      marca: produto.b,
      tamanho: tamanhoBase(produto.q, produto.u),
    })
  }
}
for (const grupo of gruposDoMatcher(itensTerceiroPasse)) aplicarFusao(grupo, 'matcher')

// modo (c): o que sobrou, por igualdade de (nome, marca, tamanho do registro)
const restantes = produtos.filter((p) => !produtosFundidos.has(p.id))
for (const { ids, motivo } of gruposEstritos(restantes)) {
  if (motivo) {
    console.warn(`  aviso: gêmeos ${ids.join(' + ')} não fundidos (${motivo})`)
    continue
  }
  aplicarFusao(ids, 'estrito')
}

// Muffatão: so acrescenta. Preço, nome e id dos outros ficam como estavam.
// Arquivo ausente, estragado ou vencido: ele sai do site e o resto segue.
const produtosSemMuffatao = produtos.length
try {
  const itens = itensDoCatalogo(lerArquivo(await readFile(join(RAIZ, ARQUIVO_DO_MUFFATAO), 'utf8')), new Date()).filter(
    (i) => !i.semEan,
  )
  const porId = new Map(itens.map((i) => [i.ean, i]))
  const jaCasados = new Set(casamentosPorNome.flatMap((c) => c.itens.map((i) => i.ean)))
  const { noProduto, novos } = casarMuffatao({
    produtos: produtos.map((p) => ({
      id: p.id,
      nome: p.n,
      marca: ehIdProprio(eanPorId.get(p.id)) ? marcaPeloNome(p.n, p.b, marcaConhecida) : p.b,
      tamanho: tamanhoBase(p.q, p.u),
    })),
    sobras: semPar.filter((i) => !jaCasados.has(i.ean)),
    muffatao: itens.map((i) => ({
      ean: i.ean,
      nome: i.nome,
      marca: marcaPeloNome(i.nome, i.marca, marcaConhecida),
      medida: i.medida,
      tamanho: tamanhoDoRegistro(i.nome, i.medida),
    })),
  })

  for (const { id, ean } of noProduto) {
    const oferta = porId.get(ean)
    const ofertas = { ...ofertasPorProduto.get(id), muffatao: oferta }
    if (oferta.vencido || !mercadosCompativeis(ofertas, ORDEM_DOS_MERCADOS).includes('muffatao')) continue
    const { n: nome } = produtos.find((p) => p.id === id)
    ofertasPorProduto.set(id, ofertas)
    adicionarPreco(id, nome, 'muffatao', oferta)
    casamentosPorNome.push({ produto: id, itens: [{ mercado: 'muffatao', ean, nome: oferta.nome }] })
  }
  for (const grupo of novos) {
    const ofertas = Object.fromEntries(
      grupo.map((g) => [g.mercado, g.mercado === 'muffatao' ? porId.get(g.ean) : porEan.get(g.ean)[g.mercado]]),
    )
    if (ofertas.muffatao.vencido || !mercadosCompativeis(ofertas, ORDEM_DOS_MERCADOS).includes('muffatao')) continue
    // o nome e o id vêm do outro mercado: o Muffatão é o último da ordem
    const primeiro = ORDEM_DOS_MERCADOS.find((m) => ofertas[m])
    const produto = adicionarProduto(grupo.find((g) => g.mercado === primeiro).ean, ofertas)
    if (produto) casamentosPorNome.push({ produto, itens: grupo.map(({ mercado, ean, nome }) => ({ mercado, ean, nome })) })
  }
  const datas = precos.filter((p) => p.m === 'muffatao').map((p) => p.d).sort()
  if (datas.length > 0) coletas.muffatao = datas.at(-1)
  console.log(`muffatao: ${itens.length} itens à venda por unidade, ${datas.length} na base, ${produtos.length - produtosSemMuffatao} produtos novos`)
} catch (erro) {
  console.warn(`::warning title=Muffatão::ficou de fora: ${erro.message}`)
}

produtos.sort((a, b) => a.n.localeCompare(b.n, 'pt-BR'))
precos.sort((a, b) => a.p.localeCompare(b.p) || a.m.localeCompare(b.m))

// trava de segurança: fusão em massa é sintoma de matcher quebrado, não de base suja
const LIMITE_FUSOES = 150
const simular = process.argv.includes('--simular')
if (fusoes.length > LIMITE_FUSOES) {
  console.error(`fusoes demais: ${fusoes.length} (limite ${LIMITE_FUSOES}) — revise o matcher`)
  if (!simular && !process.argv.includes('--forcar')) {
    console.error('a base nao foi gravada (use --forcar pra gravar assim mesmo)')
    process.exit(1)
  }
}

const clubePorMercado = Object.fromEntries(
  ORDEM_DOS_MERCADOS.filter((m) => MERCADOS[m].clube || MERCADOS[m].clubeNoEncarte).map((m) => [m, precos.filter((p) => p.m === m && p.vc).length]),
)
console.log('precos de clube na base por mercado:', clubePorMercado)

// a trava de encolhimento olha so os outros mercados: o Muffatão saindo nao pode segurar a base
const produtosAntes = await readFile(join(RAIZ, 'src/data/prices.json'), 'utf8').then(
  (texto) => {
    const mercadosPorProduto = new Map()
    for (const { p, m } of JSON.parse(texto)) if (m !== 'muffatao') mercadosPorProduto.set(p, (mercadosPorProduto.get(p) ?? 0) + 1)
    return [...mercadosPorProduto.values()].filter((n) => n >= 2).length
  },
  () => 0,
)
const coletasAntes = await readFile(join(RAIZ, 'src/data/coletas.json'), 'utf8').then(
  (texto) => JSON.parse(texto),
  () => ({}),
)
const problemas = problemasDaColeta({ lidos, produtosAntes, produtosAgora: produtosSemMuffatao, coletasAntes, agora: new Date() })
if (problemas.length > 0) {
  console.error(`coleta incompleta: ${problemas.join('; ')}`)
  if (!process.argv.includes('--forcar')) {
    console.error('a base nao foi gravada (use --forcar pra gravar assim mesmo)')
    process.exit(1)
  }
}

if (simular) {
  const com4 = fusoes.filter((f) => f.mercadosDepois.length >= 4).length
  const com5 = fusoes.filter((f) => f.mercadosDepois.length >= 5).length
  const produtosAntesDaFusao = produtos.length + fusoes.reduce((n, f) => n + f.perdedores.length, 0)
  console.log(`\n--simular: nada foi gravado`)
  console.log(`fusoes: ${fusoes.length} (matcher: ${fusoes.filter((f) => f.motivo === 'matcher').length}, estrito: ${fusoes.filter((f) => f.motivo === 'estrito').length})`)
  console.log(`produtos: ${produtosAntesDaFusao} -> ${produtos.length}`)
  console.log(`fusoes com 4+ mercados: ${com4}, com 5: ${com5}`)
  console.log(`\npara revisar (${fusoes.filter((f) => f.revisar.length > 0).length} fusoes):`)
  for (const f of fusoes.filter((f) => f.revisar.length > 0)) {
    console.log(`  - ${f.vencedor} <- ${f.perdedores.map((p) => p.id).join(', ')} [${f.revisar.join(', ')}]`)
  }
  const casamentosSuspeitos = casamentosPorNome.filter(({ itens }) =>
    itens.some((a, i) => itens.slice(i + 1).some((b) => saborEmSubconjunto(a.nome, b.nome))),
  )
  console.log(`\ncasamentos por nome com sabor em subconjunto (${casamentosSuspeitos.length}, revisar no 2o passe):`)
  for (const { produto, itens } of casamentosSuspeitos) {
    console.log(`  - ${produto}: ${itens.map((i) => i.nome).join(' | ')}`)
  }
  process.exit(0)
}

// apelidos acumulados: o mapa anterior sobrevive (URL antiga continua abrindo) e encadeia
// quando o vencedor de uma fusão antiga vira perdedor de uma nova
const fusoesAnteriores = await readFile(join(RAIZ, 'src/data/fusoes.json'), 'utf8').then(
  (texto) => JSON.parse(texto),
  () => ({ porId: {}, porEan: {} }),
)
const porId = {}
const porEanAlias = {}
const resolverApelido = (id) => {
  const fusao = fusoes.find((f) => f.perdedores.some((p) => p.id === id))
  return fusao ? fusao.vencedor : id
}
for (const [perdedor, vencedor] of Object.entries(fusoesAnteriores.porId ?? {})) {
  const novo = resolverApelido(vencedor)
  if (produtos.some((p) => p.id === novo)) porId[perdedor] = novo
}
for (const [ean, vencedor] of Object.entries(fusoesAnteriores.porEan ?? {})) {
  const novo = resolverApelido(vencedor)
  if (produtos.some((p) => p.id === novo)) porEanAlias[ean] = novo
}
for (const fusao of fusoes) {
  for (const perdedor of fusao.perdedores) {
    porId[perdedor.id] = fusao.vencedor
    if (perdedor.ean && !ehIdProprio(perdedor.ean)) porEanAlias[perdedor.ean] = fusao.vencedor
  }
}

// historico dos ultimos 30 dias (lib/historico.mjs): junta esta coleta ao que ja estava gravado
const PASTA_HISTORICO = join(RAIZ, 'src/data/historico')
// canais de onde sai o preco de cada mercado; se mudaram, o historico dele recomeca
const origemAntes = await readFile(join(RAIZ, 'dados/origem-do-historico.json'), 'utf8').then(
  (texto) => JSON.parse(texto),
  () => ({}),
)
const origem = { ...origemAntes }
const trocados = ORDEM_DOS_MERCADOS.filter((mercado) => {
  const canais = MERCADOS[mercado].canais?.join(',')
  if (!canais || !coletas[mercado] || origemAntes[mercado] === canais) return false
  origem[mercado] = canais
  return true
})
if (trocados.length > 0) console.log(`historico recomecado (mudou a loja lida): ${trocados.join(', ')}`)
const historicoAntes = esquecerMercados(await lerHistorico(PASTA_HISTORICO), trocados)
const hoje = ultimoDia(coletas)
const historico = manterProdutos(
  hoje ? podarHistorico(registrarColeta(migrarFusoes(historicoAntes, fusoes), precos, coletas), hoje) : historicoAntes,
  produtos.map((p) => p.id),
)

const indiceBusca = montarIndiceBusca(produtos, precos, coletas)
const validacaoIndice = validarIndiceBusca(indiceBusca, produtos, precos, coletas)
if (validacaoIndice.problemas.length > 0) {
  console.error(`indice de busca invalido: ${validacaoIndice.problemas.slice(0, 5).join('; ')}`)
  if (!process.argv.includes('--forcar')) {
    console.error('a base nao foi gravada (use --forcar pra gravar assim mesmo)')
    process.exit(1)
  }
}

// publicacao atomica com manifesto por ultimo (lib/publicacao.mjs): queda no meio
// nao deixa base pela metade, e o manifesto prova que a publicacao completou
const manifesto = await publicarArquivos(
  {
    'src/data/products.json': JSON.stringify(produtos) + '\n',
    'src/data/prices.json': JSON.stringify(precos) + '\n',
    'src/data/coletas.json': JSON.stringify(coletas, null, 1) + '\n',
    'src/data/ean-produtos.json': JSON.stringify(eanPorProduto) + '\n',
    'public/dados/busca-indice.json': JSON.stringify(indiceBusca) + '\n',
    'dados/casamentos-por-nome.json': JSON.stringify(casamentosPorNome, null, 1) + '\n',
    'dados/fusoes.json': JSON.stringify({ geradoEm: new Date().toISOString(), fusoes }, null, 1) + '\n',
    'src/data/fusoes.json': JSON.stringify({ porId, porEan: porEanAlias }, null, 1) + '\n',
    'dados/origem-do-historico.json': JSON.stringify(origem) + '\n',
  },
  (caminho, conteudo) => gravarAtomico(join(RAIZ, caminho), conteudo),
)
await gravarHistorico(PASTA_HISTORICO, historico)
await gravarAtomico(join(RAIZ, 'dados/manifesto-base.json'), JSON.stringify(manifesto, null, 1) + '\n')

console.log(`produtos distintos (EAN): ${porEan.size}`)
console.log(`casados por EAN: ${casadosPorEan}, por nome: ${casadosPorNome}`)
console.log(`fusoes (3o passe): ${fusoes.length} (matcher: ${fusoes.filter((f) => f.motivo === 'matcher').length}, estrito: ${fusoes.filter((f) => f.motivo === 'estrito').length})`)
console.log(`descartados (sem estoque em 2+ mercados ou embalagem diferente): ${descartados}`)
console.log(`na base do site (2+ mercados): ${produtos.length}`)
console.log('precos por mercado:', precosPorMercado)
