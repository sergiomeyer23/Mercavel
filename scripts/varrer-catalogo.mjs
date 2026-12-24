/**
 * Varre o catalogo publico de um mercado, categoria por categoria, e grava
 * dados/catalogo/<mercado>/<categoria>.json (fora do git; o site usa o que o montar-base gera).
 *
 * node scripts/varrer-catalogo.mjs --mercado muffato|festval|atacadao|irani|riviera|puppo
 *   --so <ids>      so essa categoria, pelo caminho de ids (ex: 2-18-19; no Irani, Riviera e Puppo, o id do departamento)
 *   --limite <n>    para depois de n categorias (teste)
 *   --retomar       pula categorias que ja tem arquivo
 *   --parte i/n     so a fatia i de n das categorias, pra rodar em paralelo
 */

import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { manterUltimaBoa, retratoDaPasta } from './lib/guarda.mjs'
import { VALIDADE_DIAS, arquivoVencido } from './lib/leitura.mjs'
import { MERCADOS } from './lib/mercados.mjs'
import { criarClienteMercafacil } from './lib/mercafacil.mjs'
import { criarClienteVtex } from './lib/vtex.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')

const argumentos = process.argv.slice(2)
const valorDe = (nome) => {
  const posicao = argumentos.indexOf(`--${nome}`)
  return posicao >= 0 ? argumentos[posicao + 1] : undefined
}

const nomeDoMercado = valorDe('mercado')
const mercado = MERCADOS[nomeDoMercado]
if (!mercado) {
  console.error('uso: node scripts/varrer-catalogo.mjs --mercado muffato|festval|atacadao|irani|riviera|puppo')
  process.exit(1)
}
const soCategoria = valorDe('so')
const limiteDeCategorias = Number(valorDe('limite') ?? Infinity)
const retomar = argumentos.includes('--retomar')
const [parte, totalDePartes] = (valorDe('parte') ?? '1/1').split('/').map(Number)

const ehMercafacil = mercado.tipo === 'mercafacil'
const vtex = ehMercafacil ? null : criarClienteVtex(mercado)
const mercafacil = ehMercafacil ? criarClienteMercafacil(nomeDoMercado, mercado) : null

async function categoriasParaVarrer() {
  if (ehMercafacil) {
    console.log(`${nomeDoMercado}: lendo os departamentos...`)
    const categorias = await mercafacil.planejar()
    return soCategoria ? categorias.filter((c) => c.id === soCategoria) : categorias
  }
  if (soCategoria) {
    const ids = soCategoria.split('-').map(Number)
    return [{ id: soCategoria, ids, caminho: ['(manual)'], n: await vtex.totalDaCategoria(ids) }]
  }
  console.log(`${nomeDoMercado}: lendo a arvore de categorias...`)
  const categorias = []
  for (const departamento of await vtex.arvoreDeCategorias()) categorias.push(...(await vtex.planejar(departamento)))
  return categorias
}

const jaExiste = (arquivo) => access(arquivo).then(() => true, () => false)

// data de coleta de cada arquivo da pasta; arquivo ilegivel ou sem data fica com null (conta como vencido)
async function coletasDaPasta() {
  const arquivos = (await readdir(pasta)).filter((a) => a.endsWith('.json'))
  return Promise.all(
    arquivos.map(async (arquivo) => {
      try {
        const { coletadoEm } = JSON.parse(await readFile(join(pasta, arquivo), 'utf8'))
        return { arquivo, coletadoEm }
      } catch {
        return { arquivo, coletadoEm: null }
      }
    }),
  )
}

// pasta criada antes de tudo: mesmo se a coleta falhar, o upload do artefato nao quebra por falta dela
const pasta = join(RAIZ, 'dados/catalogo', nomeDoMercado)
await mkdir(pasta, { recursive: true })

// o que ja esta na pasta veio do cache do Actions (ultima coleta boa): fica se ainda vale, sai se venceu.
// a categoria que coletar bem hoje sobrescreve o arquivo herdado; a que falhar mantem o herdado.
const agora = new Date()
let vencidos = 0
for (const { arquivo, coletadoEm } of await coletasDaPasta()) {
  if (!arquivoVencido(coletadoEm, agora)) continue
  await rm(join(pasta, arquivo))
  vencidos++
}
if (vencidos > 0) console.log(`${nomeDoMercado}: ${vencidos} arquivos vencidos (mais de ${VALIDADE_DIAS} dias) removidos`)

let todas
try {
  todas = await categoriasParaVarrer()
} catch (erro) {
  // site bloqueado (WAF) ou fora do ar: o Irani ainda tem as ofertas do dia no site institucional
  if (!(ehMercafacil && mercado.ofertasDoDia)) throw erro
  console.warn(`${nomeDoMercado}: catalogo indisponivel (${erro.message}); usando as ofertas do dia de superirani.com.br`)
  const itens = await mercafacil.ofertasDoDia()
  if (itens.length === 0) {
    console.error(`${nomeDoMercado}: nenhuma oferta lida no fallback`)
    process.exit(1)
  }
  const conteudo = { mercado: nomeDoMercado, categoriaId: 'ofertas-do-dia', caminho: ['Ofertas do dia'], coletadoEm: new Date().toISOString(), itens }
  await writeFile(join(pasta, 'ofertas-do-dia.json'), JSON.stringify(conteudo) + '\n')
  console.log(`${nomeDoMercado}: fallback gravou ${itens.length} ofertas`)
  process.exit(0)
}

console.log(`${nomeDoMercado}: ${todas.length} categorias, ${todas.reduce((soma, c) => soma + c.n, 0)} produtos`)

const categorias = todas.filter((_, i) => i % totalDePartes === parte - 1)
if (totalDePartes > 1) console.log(`${nomeDoMercado}: parte ${parte}/${totalDePartes}, ${categorias.length} categorias`)

// a arvore pode mudar de um dia pro outro e a categoria trocar de fatia: o herdado de outra fatia sai,
// senao o montar receberia dois arquivos com o mesmo nome (o herdado velho e o fresco da outra fatia)
if (totalDePartes > 1) {
  const minhas = new Set(categorias.map((c) => `${c.id}.json`))
  const deTodas = new Set(todas.map((c) => `${c.id}.json`))
  for (const { arquivo } of await coletasDaPasta()) {
    if (deTodas.has(arquivo) && !minhas.has(arquivo)) await rm(join(pasta, arquivo))
  }
}

const anterior = await retratoDaPasta(pasta)
const coletadoEm = new Date().toISOString()
let gravadas = 0
let itensGravados = 0
let falhas = 0
let comClube = 0

for (const categoria of categorias) {
  if (gravadas >= limiteDeCategorias) break
  const arquivo = join(pasta, `${categoria.id}.json`)
  if (retomar && (await jaExiste(arquivo))) continue

  const nome = categoria.caminho.join(' > ')
  try {
    let itens = ehMercafacil ? await mercafacil.varrerCategoria(categoria) : await vtex.varrerCategoria(categoria.ids)
    if (mercado.simulacao && itens.length > 0) itens = await vtex.aplicarSimulacao(itens)
    const conteudo = { mercado: nomeDoMercado, categoriaId: categoria.id, caminho: categoria.caminho, coletadoEm, itens }
    await writeFile(arquivo, JSON.stringify(conteudo) + '\n')
    gravadas++
    itensGravados += itens.length
    const doClube = itens.filter((i) => i.precoClube > 0).length
    comClube += doClube
    console.log(`  ${nome}: ${itens.length} itens${doClube > 0 ? `, ${doClube} com preco de clube` : ''}`)
  } catch (erro) {
    falhas++
    console.error(`  falhou "${nome}": ${erro.message}`)
  }
}

console.log(`${nomeDoMercado}: ${gravadas} categorias gravadas, ${itensGravados} itens`)

const trava = await manterUltimaBoa(pasta, anterior)
if (trava.caiu) {
  console.warn(`::warning title=Trava ${nomeDoMercado}::a venda caiu de ${trava.antes} para ${trava.depois} itens; mantida a leitura anterior (vale ate ${VALIDADE_DIAS} dias)`)
}

// contagem do clube: zero num mercado que publica preco de clube quer dizer que a fonte parou ou mudou.
// so avisa: a coleta do preco normal continua valendo
if (mercado.clube) {
  console.log(`${nomeDoMercado}: ${comClube} produtos com preco de clube (${mercado.clube})`)
  const falhasDoClube = mercafacil?.falhasDoClube ?? []
  if (falhasDoClube.length > 0) {
    console.warn(`::warning title=Clube ${nomeDoMercado}::${falhasDoClube.length} ofertas de clube ilegiveis, gravadas so com o preco normal (ex: ${falhasDoClube[0]})`)
  }
  if (comClube === 0 && itensGravados > 0 && !soCategoria && limiteDeCategorias === Infinity) {
    console.warn(`::warning title=Clube ${nomeDoMercado}::nenhum preco de clube (${mercado.clube}) publicado nesta coleta; confira a fonte`)
  }
} else if (mercado.clubeNoEncarte) {
  console.log(`${nomeDoMercado}: preco de clube (${mercado.clubeNoEncarte}) vem do encarte, aplicado no montar`)
} else {
  console.log(`${nomeDoMercado}: sem fonte publica de preco de clube`)
}

// herdadas = arquivos que ficaram da coleta anterior (cache) e ainda estao na validade
const herdadas = (await coletasDaPasta()).filter((c) => c.coletadoEm !== coletadoEm)
if (herdadas.length > 0) {
  const maisVelha = Math.max(...herdadas.map((c) => agora.getTime() - Date.parse(c.coletadoEm)))
  console.log(`${nomeDoMercado}: ${gravadas} categorias frescas, ${herdadas.length} herdadas (ate ${Math.floor(maisVelha / 86400000)} dias)`)
} else {
  console.log(`${nomeDoMercado}: ${gravadas} categorias frescas, 0 herdadas`)
}

// falha parcial segue (o montar usa o que veio); coleta sem nenhuma categoria e' erro
if (gravadas === 0 && categorias.length > 0) {
  console.error(`${nomeDoMercado}: nada coletado (${falhas} categorias falharam)`)
  process.exit(1)
}
if (falhas > 0) console.warn(`${nomeDoMercado}: ${falhas} de ${categorias.length} categorias falharam`)
