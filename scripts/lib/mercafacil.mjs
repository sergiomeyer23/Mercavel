// Cliente do catalogo publico de lojas feitas na plataforma Mercafacil Phygital (Irani, Riviera).
//
// O site e' Next.js e entrega cada pagina de categoria ja com os produtos no payload RSC
// (self.__next_f.push). Aqui esse payload e' lido e normalizado para o mesmo item do vtex.mjs.
// A API GraphQL do site nao expoe codigo de barras, entao o item recebe um id proprio (veja idDoItem)
// e so casa com outros mercados pelo segundo passe do montar-base (marca + tamanho + nome).
//
// Fallback do Irani: se o site bloquear a coleta (HTTP 403/WAF), le as ofertas do dia em superirani.com.br/ofertas.

import { diaDeBrasilia } from './historico.mjs'

const PAUSA_MS = 400
const TENTATIVAS = 4
const PRAZO_MS = 30_000
const LIMITE_DE_PAGINAS = 200

const CABECALHOS = {
  'User-Agent': 'Mercavel/0.2 (+https://github.com/sergiomeyer23/Mercavel; projeto de estudo)',
  Accept: 'text/html',
}

const dormir = (ms) => new Promise((resolver) => setTimeout(resolver, ms))

/** Id do item sem EAN: "mf-<mercado>-<id da loja>". Nao e' numerico, entao nunca vira codigo de barras. */
export const idDoItem = (mercado, id) => `mf-${mercado}-${id}`
export const ehIdProprio = (ean) => typeof ean === 'string' && ean.startsWith('mf-')

const numeroOuNulo = (valor) => (typeof valor === 'number' && Number.isFinite(valor) ? valor : null)

/**
 * Junta o texto que o Next empurra em self.__next_f.push([1,"..."]). Cada trecho e' um literal JSON.
 * Trecho ilegivel e' ignorado: um pedaco quebrado nao pode derrubar a pagina inteira.
 */
export function juntarPayload(html) {
  let texto = ''
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    try {
      texto += JSON.parse(m[1])
    } catch {
      /* trecho ilegivel */
    }
  }
  return texto
}

/** Extrai o objeto JSON que comeca em texto[inicio] === '{' contando chaves, respeitando strings. */
function objetoEm(texto, inicio) {
  let fundo = 0
  let dentroDeTexto = false
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i]
    if (dentroDeTexto) {
      if (c === '\\') i++
      else if (c === '"') dentroDeTexto = false
    } else if (c === '"') dentroDeTexto = true
    else if (c === '{') fundo++
    else if (c === '}' && --fundo === 0) return texto.slice(inicio, i + 1)
  }
  return null
}

/** Produtos crus (EcommerceProduct) e paginacao de uma pagina de categoria. */
export function lerPagina(html) {
  const texto = juntarPayload(html)
  const produtos = []
  const vistos = new Set()
  const marca = '{"__typename":"EcommerceProduct"'
  for (let i = texto.indexOf(marca); i >= 0; i = texto.indexOf(marca, i + 1)) {
    const bruto = objetoEm(texto, i)
    if (!bruto) continue
    try {
      const produto = JSON.parse(bruto)
      if (produto?.id !== undefined && !vistos.has(produto.id)) {
        vistos.add(produto.id)
        produtos.push(produto)
      }
    } catch {
      /* objeto cortado */
    }
  }
  const pag = texto.match(/"pagination":\{"page":(\d+),"records":(\d+),"totalPages":(\d+)\}/)
  return {
    produtos,
    pagina: pag ? Number(pag[1]) : null,
    registros: pag ? Number(pag[2]) : null,
    totalDePaginas: pag ? Number(pag[3]) : null,
  }
}

const ehObjeto = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor)

/** "limite de 6 por cliente", "a partir de 3 unidades"... null quando a loja nao informa (0 = sem limite). */
function textoDaCondicao(minimo, maximo) {
  const partes = []
  if (minimo > 1) partes.push(`a partir de ${minimo} unidades`)
  if (maximo > 0) partes.push(`limite de ${maximo} por cliente`)
  return partes.length > 0 ? partes.join(', ') : null
}

const diaDaOferta = (data) => {
  const instante = Date.parse(data)
  return Number.isNaN(instante) ? null : diaDeBrasilia(instante)
}

/**
 * Preco de clube publicado pela loja, com a mesma regra que ela usa pra mostrar o selo "Clube":
 *   - clubSale: oferta do clube (Irani);
 *   - showcaseSale com salesChannel PHYGITAL: oferta de vitrine do clube (Riviera).
 * Vitrine ECOMMERCE e' "exclusivo online", aberta a todos: nao e' clube. Oferta personalizada (por pessoa)
 * e "leve X pague Y" (nao tem preco unitario) ficam de fora. Devolve null quando nao ha preco de clube e
 * lanca erro quando a oferta existe mas veio num formato desconhecido.
 */
export function lerClube(bruto, agora = new Date()) {
  const vitrine = bruto.showcaseSale
  if (vitrine && !ehObjeto(vitrine)) throw new Error('showcaseSale em formato desconhecido')
  const daVitrine =
    vitrine &&
    String(vitrine.salesChannel ?? '').toLowerCase() === 'phygital' &&
    !vitrine.personalized &&
    !(vitrine.offer?.take > 0 || vitrine.offer?.pay > 0)
  if (daVitrine) {
    if (!(numeroOuNulo(vitrine.discountedPrice) > 0)) throw new Error('showcaseSale sem discountedPrice')
    // a vitrine pode anunciar antes de comecar
    if (Date.parse(vitrine.startDate) > agora.getTime()) return null
    return {
      preco: vitrine.discountedPrice,
      condicao: textoDaCondicao(vitrine.offer?.minimumPerPurchase, vitrine.offer?.maximumPerClient),
      ate: diaDaOferta(vitrine.endDate),
    }
  }
  const oferta = bruto.clubSale
  if (!oferta) return null
  if (!ehObjeto(oferta)) throw new Error('clubSale em formato desconhecido')
  if (!(numeroOuNulo(oferta.priceWithDiscount) > 0)) throw new Error('clubSale sem priceWithDiscount')
  return {
    preco: oferta.priceWithDiscount,
    condicao: textoDaCondicao(oferta.minimunQuantity, oferta.maximunQuantity),
    ate: diaDaOferta(oferta.endDate),
  }
}

/**
 * Converte um produto cru no item do catalogo. Devolve null se nao tem id, nome ou preco usavel.
 * Preco: o do clube so vale com cadastro no clube, entao o preco normal e' o que compara;
 * promocao aberta a todos (sem clube) vira o preco e o normal vira precoLista.
 * O clube entra a parte (precoClube, clube, condicaoClube, clubeAte) e so quando e' menor que o preco.
 * Se a leitura do clube falhar, o item segue com o preco normal e aoFalharClube recebe o erro.
 */
export function normalizarProduto(bruto, mercado, loja, base, { clube = null, aoFalharClube, agora } = {}) {
  if (bruto === null || typeof bruto !== 'object') return null
  const id = String(bruto.id ?? '').trim()
  const nome = typeof bruto.name === 'string' ? bruto.name.replace(/�/g, '').replace(/\s+/g, ' ').trim() : ''
  if (!id || !nome) return null

  const normal = numeroOuNulo(bruto.price)
  const comDesconto = numeroOuNulo(bruto.priceWithDiscount)
  if (!(normal > 0)) return null

  const promocaoAberta = !bruto.clubSale && comDesconto > 0 && comDesconto < normal
  const preco = promocaoAberta ? comDesconto : normal
  let oferta = null
  try {
    oferta = lerClube(bruto, agora)
  } catch (erro) {
    aoFalharClube?.(erro, nome)
  }
  const temClube = oferta !== null && oferta.preco < preco

  // foto original do produto: a imagem principal do catálogo; sem imagem, o site mostra o emoji
  const imagens = Array.isArray(bruto.images) ? bruto.images : []
  const imagemPrincipal = imagens.find((i) => i?.isMain)?.url ?? imagens[0]?.url ?? null
  const imagem =
    (typeof bruto.image === 'string' && bruto.image.trim() ? bruto.image.trim() : null) ??
    (typeof imagemPrincipal === 'string' && imagemPrincipal.trim() ? imagemPrincipal.trim() : null)

  return {
    ean: idDoItem(mercado, id),
    sku: id,
    nome,
    marca: typeof bruto.brand === 'string' && bruto.brand.trim() ? bruto.brand.trim() : null,
    preco,
    precoLista: promocaoAberta ? normal : null,
    precoClube: temClube ? oferta.preco : null,
    ...(temClube && clube ? { clube } : {}),
    ...(temClube && oferta.condicao ? { condicaoClube: oferta.condicao } : {}),
    ...(temClube && oferta.ate ? { clubeAte: oferta.ate } : {}),
    disponivel: numeroOuNulo(bruto.stock) > 0,
    medida: bruto.unitOfMeasurement?.abbreviation ?? null,
    multiplicador: null,
    caminho: typeof bruto.department === 'string' && bruto.department ? bruto.department : null,
    link: typeof bruto.slug === 'string' && bruto.modelId ? `${base}/${loja}/produto/m/${bruto.slug}-${bruto.modelId}` : null,
    imagem,
  }
}

/** Departamentos (slug-id) que aparecem como links na pagina inicial da loja. */
export function lerDepartamentos(html, loja) {
  const achados = new Map()
  const padrao = new RegExp(`href="/${loja.replace(/[^\w-]/g, '')}/([a-z0-9-]+)-(\\d+)"`, 'gi')
  for (const m of html.matchAll(padrao)) {
    const id = m[2]
    // "promocoes-99999" e' vitrine, repete produtos de outros departamentos
    if (id === '99999' || m[1] === 'produto') continue
    if (!achados.has(id)) achados.set(id, { id, slug: `${m[1]}-${id}`, nome: m[1].replace(/-/g, ' ') })
  }
  return [...achados.values()]
}

/** Ofertas do dia do site institucional do Irani (fallback): { nome, preco }. */
export function lerOfertasDoIrani(html) {
  const itens = []
  const padrao = /<p class="slide-offers-item"><a[^>]*>([^<]+)<\/a><\/p><p class="slide-offers-price"><a[^>]*>R\$\s*([\d.]+,\d{2})/g
  for (const m of html.matchAll(padrao)) {
    const preco = Number(m[2].replace(/\./g, '').replace(',', '.'))
    const nome = m[1].replace(/�/g, '').trim()
    if (nome && preco > 0) itens.push({ nome, preco })
  }
  return itens
}

export function criarClienteMercafacil(nomeDoMercado, mercado) {
  const { base, loja, clube } = mercado
  const falhasDoClube = [] // mensagens, pro resumo da coleta

  async function pedir(url) {
    for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
      try {
        const resposta = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(PRAZO_MS), redirect: 'follow' })
        if (resposta.status === 429 || resposta.status >= 500) throw new Error(`HTTP ${resposta.status}`)
        return resposta
      } catch (erro) {
        if (tentativa === TENTATIVAS) throw erro
        console.warn(`  aviso: ${new URL(url).pathname} falhou (${erro.message}); tentativa ${tentativa}/${TENTATIVAS}`)
        await dormir(2000 * tentativa)
      }
    }
  }

  async function texto(url) {
    const resposta = await pedir(url)
    if (!resposta.ok) {
      const erro = new Error(`HTTP ${resposta.status}`)
      erro.status = resposta.status
      throw erro
    }
    return resposta.text()
  }

  const aoFalharClube = (erro, nome) => falhasDoClube.push(`${nome}: ${erro.message}`)

  const urlDaCategoria = (slug, pagina) => `${base}/${loja}/${slug}${pagina > 1 ? `?page=${pagina}` : ''}`

  /** Categorias a varrer: um departamento por arquivo. n = total de produtos informado pelo site. */
  async function planejar() {
    const departamentos = lerDepartamentos(await texto(`${base}/${loja}`), loja)
    if (departamentos.length === 0) throw new Error('nenhum departamento encontrado na pagina inicial')
    const categorias = []
    for (const departamento of departamentos) {
      try {
        const { registros, produtos } = lerPagina(await texto(urlDaCategoria(departamento.slug, 1)))
        const n = registros ?? produtos.length
        if (n > 0) categorias.push({ id: departamento.id, slug: departamento.slug, caminho: [departamento.nome], n })
      } catch (erro) {
        console.warn(`  aviso: departamento "${departamento.slug}" ignorado no planejamento: ${erro.message}`)
      }
      await dormir(PAUSA_MS)
    }
    return categorias
  }

  async function varrerCategoria(categoria) {
    const itens = []
    const vistos = new Set()
    let totalDePaginas = 1
    for (let pagina = 1; pagina <= Math.min(totalDePaginas, LIMITE_DE_PAGINAS); pagina++) {
      const lida = lerPagina(await texto(urlDaCategoria(categoria.slug, pagina)))
      if (pagina === 1) totalDePaginas = lida.totalDePaginas ?? 1
      if (lida.produtos.length === 0) break
      for (const bruto of lida.produtos) {
        const item = normalizarProduto(bruto, nomeDoMercado, loja, base, { clube, aoFalharClube })
        if (item && !vistos.has(item.sku)) {
          vistos.add(item.sku)
          itens.push(item)
        }
      }
      await dormir(PAUSA_MS)
    }
    return itens
  }

  /** Fallback do Irani: ofertas do dia. Sem marca e sem estoque no HTML, entao quase nao casa com outros mercados. */
  async function ofertasDoDia() {
    const itens = []
    for (const { nome, preco } of lerOfertasDoIrani(await texto('https://superirani.com.br/ofertas'))) {
      itens.push({
        ean: idDoItem(nomeDoMercado, `oferta-${nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
        sku: null,
        nome,
        marca: null,
        preco,
        precoLista: null,
        precoClube: null,
        disponivel: true,
        medida: null,
        multiplicador: null,
        caminho: null,
        link: `${base}/${loja}/ofertas-clube`,
      })
    }
    return itens
  }

  return { planejar, varrerCategoria, ofertasDoDia, falhasDoClube }
}
