// Cliente das APIs publicas de catalogo e carrinho de uma loja VTEX.

const PAGINA = 50
// a VTEX nao entrega resultado alem de 2500 por consulta
const LIMITE_POR_CONSULTA = 2450
const PAUSA_MS = 300
const TENTATIVAS = 5
// sem prazo, uma conexao pendurada trava o job inteiro
const PRAZO_MS = 30_000

const CABECALHOS = {
  'User-Agent': 'Mercavel/0.2 (+https://github.com/sergiomeyer23/Mercavel; projeto de estudo)',
  Accept: 'application/json',
}

const dormir = (ms) => new Promise((resolver) => setTimeout(resolver, ms))

// subcategoria so e' achada pelo caminho de ids (C:/2/18/19/); o id solto so funciona nas raizes
const filtroDeCategoria = (ids) => `C:/${ids.join('/')}/`

const EAN_VALIDO = /^\d{8,14}$/

export function normalizarEan(bruto) {
  const texto = String(bruto ?? '').trim()
  if (!EAN_VALIDO.test(texto)) return null
  const semZeros = texto.replace(/^0+/, '')
  // 13 digitos comecando com 2 e' codigo interno de balanca ou da loja, nao identifica o produto
  if (semZeros.length === 13 && semZeros.startsWith('2')) return null
  return semZeros
}

export function criarClienteVtex(mercado) {
  async function pedir(url, opcoes = {}) {
    for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
      try {
        const resposta = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(PRAZO_MS), ...opcoes })
        if (resposta.status === 429 || resposta.status >= 500) throw new Error(`HTTP ${resposta.status}`)
        return resposta
      } catch (erro) {
        if (tentativa === TENTATIVAS) throw erro
        console.warn(`  aviso: ${new URL(url).pathname} falhou (${erro.message}); tentativa ${tentativa}/${TENTATIVAS}`)
        await dormir(2000 * tentativa)
      }
    }
  }

  // mercado sem canais: uma consulta so, sem sc
  const canais = mercado.canais ?? [null]

  const urlDeBusca = (ids, de, ate, canal) =>
    `${mercado.base}/api/catalog_system/pub/products/search?fq=${filtroDeCategoria(ids)}&_from=${de}&_to=${ate}${canal ? `&sc=${canal}` : ''}`

  async function arvoreDeCategorias() {
    const resposta = await pedir(`${mercado.base}/api/catalog_system/pub/category/tree/4`)
    if (!resposta.ok) throw new Error(`arvore de categorias: HTTP ${resposta.status}`)
    return resposta.json()
  }

  // com mais de um canal vale o maior total: cada canal e' paginado a parte
  async function totalDaCategoria(ids) {
    let maior = 0
    for (const canal of canais) {
      const resposta = await pedir(urlDeBusca(ids, 0, 0, canal))
      const total = (resposta.headers.get('resources') ?? '').match(/\/(\d+)$/)
      if (total) maior = Math.max(maior, Number(total[1]))
    }
    return maior
  }

  // Lista o que varrer: a propria categoria se couber numa consulta, senao as filhas.
  async function planejar(no, trilhaPai = [], idsPai = []) {
    const ids = [...idsPai, no.id]
    const trilha = [...trilhaPai, no.name]
    const total = await totalDaCategoria(ids)
    await dormir(PAUSA_MS)
    if (total === 0) return []

    const filhos = no.children ?? []
    if (total <= LIMITE_POR_CONSULTA || filhos.length === 0) {
      if (total > LIMITE_POR_CONSULTA) {
        console.warn(`  aviso: "${trilha.join(' > ')}" tem ${total} itens e nao tem filhas; pego so os primeiros ${LIMITE_POR_CONSULTA}`)
      }
      return [{ id: ids.join('-'), ids, caminho: trilha, n: total }]
    }

    const categorias = []
    for (const filho of filhos) categorias.push(...(await planejar(filho, trilha, ids)))
    return categorias
  }

  function lerProduto(produto) {
    // descrição do catálogo (texto do mercado, não ficha técnica): sem HTML, no máximo 1000 caracteres
    const descricao = String(produto.description ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1000) || null
    const itens = []
    for (const item of produto.items ?? []) {
      const ean = normalizarEan(item.ean)
      // carne de balcao nao tem codigo de barras, so o codigo da loja: entra marcada, fora do casamento por EAN
      const semEan = !ean && item.measurementUnit === 'kg'
      if (!ean && !semEan) continue
      const oferta = item.sellers?.[0]?.commertialOffer ?? {}
      // com simulacao o preco do catalogo e' descartado depois, entao nao filtra aqui
      if (!(oferta.Price > 0) && !mercado.simulacao) continue
      itens.push({
        ean: ean ?? `kg-${item.itemId}`,
        ...(semEan && { semEan }),
        sku: item.itemId,
        nome: produto.productName,
        marca: produto.brand ?? null,
        preco: oferta.Price,
        precoLista: oferta.ListPrice > oferta.Price ? oferta.ListPrice : null,
        disponivel: Boolean(oferta.IsAvailable),
        medida: item.measurementUnit ?? null,
        multiplicador: item.unitMultiplier ?? null,
        caminho: produto.categories?.[0] ?? null,
        link: produto.link ?? null,
        // foto original do produto (primeira imagem do item); sem imagem, o site mostra o emoji
        imagem: item.images?.[0]?.imageUrl ?? null,
        descricao,
      })
    }
    return itens
  }

  async function varrerCanal(ids, canal) {
    const itens = []
    for (let de = 0; de < LIMITE_POR_CONSULTA; de += PAGINA) {
      const resposta = await pedir(urlDeBusca(ids, de, de + PAGINA - 1, canal))
      if (!resposta.ok && resposta.status !== 206) throw new Error(`HTTP ${resposta.status}`)
      const lote = await resposta.json()
      if (!Array.isArray(lote) || lote.length === 0) break
      for (const produto of lote) itens.push(...lerProduto(produto))
      // pagina incompleta nao e' o fim: a VTEX esconde produto no meio da lista; so a vazia encerra
      await dormir(PAUSA_MS)
    }
    return itens
  }

  async function varrerCategoria(ids) {
    if (!mercado.canais) return varrerCanal(ids, null)
    // o preco e' o da primeira loja da lista que tem o item a venda; o que nenhuma vende sai
    const porSku = new Map()
    for (const canal of canais) {
      for (const item of await varrerCanal(ids, canal)) {
        if (item.disponivel && item.preco > 0 && !porSku.has(item.sku)) porSku.set(item.sku, item)
      }
    }
    return [...porSku.values()]
  }

  // Troca preco e estoque do catalogo pelos da simulacao de carrinho no CEP de Cascavel.
  async function aplicarSimulacao(itens) {
    const { cep, vendedores } = mercado.simulacao
    const semLeitura = new Set()
    const semResposta = new Map(itens.map((item) => [String(item.sku), item]))
    for (const item of itens) item.disponivel = false

    for (const vendedor of vendedores) {
      const skus = [...semResposta.keys()]
      for (let inicio = 0; inicio < skus.length; inicio += PAGINA) {
        const lote = skus.slice(inicio, inicio + PAGINA)
        const resposta = await pedir(`${mercado.base}/api/checkout/pub/orderforms/simulation?sc=1`, {
          method: 'POST',
          headers: { ...CABECALHOS, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: lote.map((id) => ({ id, quantity: 1, seller: vendedor })),
            country: 'BRA',
            postalCode: cep,
          }),
        })
        if (!resposta.ok) {
          // sem resposta o lote inteiro ficaria como "sem estoque" sem ninguem saber
          for (const id of lote) semLeitura.add(id)
          console.warn(`  aviso: simulacao HTTP ${resposta.status} (vendedor ${vendedor}, ${lote.length} itens)`)
          continue
        }
        for (const resultado of (await resposta.json()).items ?? []) {
          const item = semResposta.get(String(resultado.id))
          if (item && resultado.availability === 'available' && resultado.sellingPrice > 0) {
            item.preco = resultado.sellingPrice / 100
            item.precoLista = resultado.listPrice > resultado.sellingPrice ? resultado.listPrice / 100 : null
            item.disponivel = true
            semResposta.delete(String(resultado.id))
          }
        }
        await dormir(PAUSA_MS)
      }
    }
    // lote que falhou e nenhum outro vendedor respondeu: a categoria falha e vale a ultima leitura boa dela
    const perdidos = [...semLeitura].filter((id) => semResposta.has(id)).length
    if (perdidos > 0) throw new Error(`simulacao sem resposta para ${perdidos} itens`)
    // so o que uma loja de Cascavel vende: o preco do catalogo e' de outro vendedor
    return itens.filter((item) => item.disponivel)
  }

  return { arvoreDeCategorias, totalDaCategoria, planejar, varrerCategoria, aplicarSimulacao, lerProduto }
}
