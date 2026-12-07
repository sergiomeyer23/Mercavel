/**
 * Coleta o catalogo da Farmacia Estrela (Cascavel/PR) e grava
 * dados/farmacia/estrela.json.
 *
 *   node scripts/coletar-farmacia-estrela.mjs [--limite <n>]   (n paginas, pra teste)
 *
 * A loja e' Linx Commerce e a busca do proprio site usa a API publica do
 * Rocket Search (Linx Impulse), a mesma que o navegador chama: o coletor le
 * a chave publica da vitrine no HTML da home (data-api-key do script do
 * Rocket Search) e chama GET /api/v2/search com o Origin da loja, igual ao
 * navegador. Sem login, sem burlar nada: sem o Origin da loja a API recusa
 * ("Dominio nao autorizado").
 *
 * Preco e' o preco a vista do site; so entra produto com preco > 0 e
 * estoque > 0. O EAN vem do `upc` da variacao (quando a loja informa).
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://www.farmaciaestrela.com.br'
const API = 'https://api.rocketsearch.com.br/api/v2'
const LOJA = 'farmacia-estrela'
const TAMANHO_DA_PAGINA = 100
const PAUSA_MS = 300
const TENTATIVAS = 5
const PRAZO_MS = 30_000

const CABECALHOS = {
  'User-Agent': 'Mercavel/0.2 (+https://github.com/sergiomeyer23/Mercavel; projeto de estudo)',
  Accept: 'application/json',
}

const dormir = (ms) => new Promise((resolver) => setTimeout(resolver, ms))
const argumentos = process.argv.slice(2)
const valorDe = (nome) => {
  const posicao = argumentos.indexOf(`--${nome}`)
  return posicao >= 0 ? argumentos[posicao + 1] : undefined
}
const limiteDePaginas = Number(valorDe('limite') ?? Infinity)

const EAN_VALIDO = /^\d{8,14}$/

// mesma regra de scripts/lib/vtex.mjs: 13 digitos comecando com 2 e'
// codigo interno da loja, nao identifica o produto
function normalizarEan(bruto) {
  const texto = String(bruto ?? '').trim()
  if (!EAN_VALIDO.test(texto)) return null
  const semZeros = texto.replace(/^0+/, '')
  if (semZeros.length === 13 && semZeros.startsWith('2')) return null
  // codigo interno da loja com zeros a esquerda (ex.: 0000000408790) vira
  // um numero curto depois de tirar os zeros: nao e' EAN, descarta
  if (semZeros.length < 8 || semZeros.length > 14) return null
  return semZeros
}

async function pedir(url, opcoes = {}) {
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    try {
      const resposta = await fetch(url, { signal: AbortSignal.timeout(PRAZO_MS), ...opcoes })
      if (resposta.status === 429 || resposta.status >= 500) throw new Error(`HTTP ${resposta.status}`)
      return resposta
    } catch (erro) {
      if (tentativa === TENTATIVAS) throw erro
      console.warn(`  aviso: ${new URL(url).pathname} falhou (${erro.message}); tentativa ${tentativa}/${TENTATIVAS}`)
      await dormir(2000 * tentativa)
    }
  }
}

async function chavePublicaDaVitrine() {
  // a home da Linx recusa UA generico (403); o navegador manda o UA do
  // Chrome, entao o coletor manda o mesmo so pra ler a chave publica
  const resposta = await pedir(SITE + '/', {
    headers: {
      ...CABECALHOS,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    },
  })
  if (!resposta.ok) throw new Error(`home: HTTP ${resposta.status}`)
  const html = await resposta.text()
  const chave = html.match(/data-api-key="([^"]+)"/)?.[1]
  if (!chave) throw new Error('chave publica do Rocket Search nao encontrada na home')
  return chave
}

function lerProduto(produto) {
  const preco = Number(produto.price)
  if (!(preco > 0) || !(Number(produto.stock) > 0)) return null
  const variacao = (produto.variations ?? []).find((v) => v?.upc) ?? produto.variations?.[0]
  return {
    ean: normalizarEan(variacao?.upc),
    nome: String(produto.name ?? '').trim(),
    marca: produto.brand?.name ? String(produto.brand.name).trim() : '',
    preco,
    link: produto.url ? SITE + produto.url : null,
  }
}

const chave = await chavePublicaDaVitrine()
const cabecalhosDaApi = { ...CABECALHOS, 'X-API-Key': chave, Origin: SITE, Referer: SITE + '/' }

const coletadoEm = new Date().toISOString()
const itens = []
const vistos = new Set()
let pagina = 1
let total = null
let semEan = 0

while (pagina <= limiteDePaginas) {
  const url =
    `${API}/search?storeId=${LOJA}&q=&fields=id,name,price,brand,sku,stock,url,variations` +
    `&page=${pagina}&size=${TAMANHO_DA_PAGINA}`
  const resposta = await pedir(url, { headers: cabecalhosDaApi })
  if (!resposta.ok) throw new Error(`busca pagina ${pagina}: HTTP ${resposta.status}`)
  const dados = await resposta.json()
  if (total === null) {
    total = dados.total
    console.log(`estrela: ${total} produtos no catalogo`)
  }
  for (const produto of dados.products ?? []) {
    if (vistos.has(String(produto.id))) continue
    vistos.add(String(produto.id))
    const item = lerProduto(produto)
    if (!item) continue
    if (!item.ean) semEan++
    itens.push(item)
  }
  console.log(`  pagina ${pagina}/${dados.totalPages ?? '?'}: ${itens.length} itens validos ate aqui`)
  if (!dados.hasNextPage) break
  pagina++
  await dormir(PAUSA_MS)
}

const pasta = join(RAIZ, 'dados/farmacia')
await mkdir(pasta, { recursive: true })
await writeFile(
  join(pasta, 'estrela.json'),
  JSON.stringify({ farmacia: 'Estrela', site: SITE, coletadoEm, totalNoCatalogo: total, itens }, null, 2) + '\n',
)
console.log(`estrela: ${itens.length} itens gravados (${semEan} sem EAN informado pela loja)`)
