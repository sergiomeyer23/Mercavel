// Gerador e validador do índice compacto da busca (public/dados/busca-indice.json).
// Mantém 100% de paridade com src/data/{products,prices,coletas}.json, incluindo os 3 modos
// do filtro de clube e a data exata do mercado/item exibido, dentro do teto de 300 KB gzip.

import { gzipSync } from 'node:zlib'

export const VERSAO_INDICE_BUSCA = 1
export const TETO_GZIP_BYTES = 300 * 1024

const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

export function diaIso(iso) {
  return typeof iso === 'string' && iso.length >= 10 ? iso.slice(0, 10) : ''
}

export function clubeValidoNoDia(preco, hoje) {
  if (!preco || typeof preco.vc !== 'number' || !preco.cl) return false
  if (!(preco.vc > 0 && preco.vc < preco.v)) return false
  if (preco.cf && preco.cf < hoje) return false
  return true
}

/**
 * Monta o objeto do índice compacto v1 a partir dos JSONs compactos da base.
 * Usa exatamente a mesma ordenação estável de precosDisponiveis/precosComClube.
 */
export function montarIndiceBusca(produtos, precos, coletas, agora = new Date()) {
  const hoje = formatoDia.format(agora)
  const porProduto = new Map()
  for (const p of precos) {
    if (p.a !== 1) continue
    let lista = porProduto.get(p.p)
    if (!lista) {
      lista = []
      porProduto.set(p.p, lista)
    }
    lista.push(p)
  }

  const mercadosSet = new Set(Object.keys(coletas ?? {}))
  for (const p of precos) if (p.a === 1 && p.m) mercadosSet.add(p.m)
  const mercados = [...mercadosSet].sort()
  const mercadoIdx = new Map(mercados.map((m, i) => [m, i]))
  const coletaDia = Object.fromEntries(mercados.map((m) => [m, diaIso(coletas?.[m])]))

  const categorias = [...new Set(produtos.map((p) => p.c).filter(Boolean))].sort()
  const categoriaIdx = new Map(categorias.map((c, i) => [c, i]))

  const clubesSet = new Set()
  for (const p of precos) {
    if (p.a === 1 && clubeValidoNoDia(p, hoje)) clubesSet.add(p.cl)
  }
  const clubesNomes = [...clubesSet].sort()
  const clubeIdx = new Map(clubesNomes.map((c, i) => [c, i]))

  const itens = []
  const clubes = {}

  for (let i = 0; i < produtos.length; i++) {
    const prod = produtos[i]
    const emEstoque = porProduto.get(prod.id) ?? []
    const normais = [...emEstoque].sort((a, b) => a.v - b.v)
    const minN = normais[0] ?? null
    const maxN = normais.length > 0 ? normais[normais.length - 1] : null

    const dMin = minN?.d ? diaIso(minN.d) : ''
    const dataOverride = minN && dMin && dMin !== coletaDia[minN.m] ? dMin : ''

    // Tupla: [id, nome, marca, unidade, catIdx, qtdMercados, minNormal, minMercadoIdx, maxNormal, dataOverride?]
    const tupla = [
      prod.id,
      prod.n,
      prod.b ?? '',
      prod.t ?? '',
      categoriaIdx.get(prod.c) ?? -1,
      emEstoque.length,
      minN ? minN.v : null,
      minN ? (mercadoIdx.get(minN.m) ?? -1) : -1,
      maxN ? maxN.v : null,
    ]
    if (dataOverride) tupla.push(dataOverride)
    itens.push(tupla)

    // Bloco esparso: guarda todas as ofertas em estoque dos produtos que têm oferta de clube válida
    // (mantendo a ordem original de prices.json para desempate idêntico nos 3 modos de clube)
    const temClube = emEstoque.some((p) => clubeValidoNoDia(p, hoje))
    if (temClube) {
      clubes[String(i)] = emEstoque.map((p) => {
        const dP = p.d ? diaIso(p.d) : ''
        const dDiff = dP && dP !== coletaDia[p.m] ? dP : ''
        const oferta = [mercadoIdx.get(p.m) ?? -1, p.v, dDiff]
        if (clubeValidoNoDia(p, hoje)) {
          oferta.push(p.vc, clubeIdx.get(p.cl) ?? -1, p.cc ?? '', p.cf ?? '')
        }
        return oferta
      })
    }
  }

  const geradoEm = Object.values(coletas ?? {}).filter(Boolean).sort().at(-1) ?? agora.toISOString()

  return {
    v: VERSAO_INDICE_BUSCA,
    geradoEm,
    coletas: Object.fromEntries(mercados.filter((m) => coletas?.[m]).map((m) => [m, coletas[m]])),
    mercados,
    categorias,
    clubesNomes,
    itens,
    clubes,
  }
}

/**
 * Valida TODOS os itens do índice contra a base de origem e mede o tamanho em bytes/gzip.
 * Retorna lista de problemas (vazia = 100% íntegro) e estatísticas medidas.
 */
export function validarIndiceBusca(indice, produtos, precos, coletas, opcoes = {}) {
  const { agora = new Date(), tetoGzipBytes = TETO_GZIP_BYTES } = opcoes
  const hoje = formatoDia.format(agora)
  const problemas = []

  if (!indice || typeof indice !== 'object') {
    return { problemas: ['índice ausente ou inválido'], stats: null }
  }
  if (indice.v !== VERSAO_INDICE_BUSCA) {
    problemas.push(`versão inválida: esperado ${VERSAO_INDICE_BUSCA}, veio ${String(indice.v)}`)
  }
  if (!Array.isArray(indice.itens) || !Array.isArray(indice.mercados) || !Array.isArray(indice.categorias)) {
    return { problemas: [...problemas, 'estrutura principal ausente'], stats: null }
  }

  if (indice.itens.length !== produtos.length) {
    problemas.push(`contagem de produtos diverge: índice=${indice.itens.length}, base=${produtos.length}`)
  }

  const produtosPorId = new Map(produtos.map((p) => [p.id, p]))
  const precosEmEstoquePorProduto = new Map()
  for (const p of precos) {
    if (p.a !== 1) continue
    let lista = precosEmEstoquePorProduto.get(p.p)
    if (!lista) {
      lista = []
      precosEmEstoquePorProduto.set(p.p, lista)
    }
    lista.push(p)
  }

  const idsVistos = new Set()
  let ofertasClubeContadas = 0

  for (let i = 0; i < indice.itens.length; i++) {
    const row = indice.itens[i]
    const [id, nome, marca, unidade, catIdx, qtdMercados, minNormal, minMercadoIdx, maxNormal, dataOverride] = row
    if (typeof id !== 'string' || !id) {
      problemas.push(`item[${i}] sem id válido`)
      continue
    }
    if (idsVistos.has(id)) {
      problemas.push(`id duplicado no índice: ${id}`)
      continue
    }
    idsVistos.add(id)

    const origem = produtosPorId.get(id)
    if (!origem) {
      problemas.push(`id não existe na base de origem (página /produto/${id} não resolveria): ${id}`)
      continue
    }

    if (nome !== origem.n) problemas.push(`nome diverge em ${id}`)
    if (marca !== (origem.b ?? '')) problemas.push(`marca diverge em ${id}`)
    if (unidade !== (origem.t ?? '')) problemas.push(`unidade diverge em ${id}`)
    if (indice.categorias[catIdx] !== origem.c) problemas.push(`categoria diverge em ${id}`)

    const emEstoque = precosEmEstoquePorProduto.get(id) ?? []
    const normais = [...emEstoque].sort((a, b) => a.v - b.v)
    const minOrigem = normais[0] ?? null
    const maxOrigem = normais.length > 0 ? normais[normais.length - 1] : null

    if (qtdMercados !== emEstoque.length) {
      problemas.push(`qtdMercados diverge em ${id}: índice=${qtdMercados}, base=${emEstoque.length}`)
    }
    if ((minOrigem?.v ?? null) !== minNormal) {
      problemas.push(`minNormal diverge em ${id}: índice=${minNormal}, base=${minOrigem?.v ?? null}`)
    }
    const mercadoIndice = minMercadoIdx >= 0 ? indice.mercados[minMercadoIdx] : null
    if ((minOrigem?.m ?? null) !== mercadoIndice) {
      problemas.push(`minMercado diverge em ${id}: índice=${mercadoIndice}, base=${minOrigem?.m ?? null}`)
    }
    if ((maxOrigem?.v ?? null) !== maxNormal) {
      problemas.push(`maxNormal diverge em ${id}: índice=${maxNormal}, base=${maxOrigem?.v ?? null}`)
    }
    if (minOrigem) {
      const dataBase = diaIso(minOrigem.d ?? coletas?.[minOrigem.m] ?? '')
      const dataIndice = dataOverride || diaIso(indice.coletas?.[mercadoIndice] ?? '')
      if (dataIndice !== dataBase) {
        problemas.push(`data do menor preço normal diverge em ${id}: índice=${dataIndice}, base=${dataBase}`)
      }
    }

    // Conferência de clube
    const clubesOrigem = emEstoque.filter((p) => clubeValidoNoDia(p, hoje))
    const blocoClube = indice.clubes?.[String(i)]
    if (clubesOrigem.length === 0) {
      if (blocoClube !== undefined) problemas.push(`bloco de clube indevido em ${id}`)
    } else {
      if (!Array.isArray(blocoClube) || blocoClube.length !== emEstoque.length) {
        problemas.push(`bloco de clube incompleto em ${id}`)
      } else {
        for (let j = 0; j < emEstoque.length; j++) {
          const orig = emEstoque[j]
          const o = blocoClube[j]
          const m = indice.mercados[o[0]]
          const dataOrig = diaIso(orig.d ?? coletas?.[orig.m] ?? '')
          const dataInd = o[2] || diaIso(indice.coletas?.[m] ?? '')
          if (m !== orig.m || o[1] !== orig.v || dataInd !== dataOrig) {
            problemas.push(`oferta[${j}] diverge em ${id}`)
            break
          }
          const temClubeOrig = clubeValidoNoDia(orig, hoje)
          const temClubeInd = o.length > 3
          if (temClubeOrig !== temClubeInd) {
            problemas.push(`presença de clube na oferta[${j}] diverge em ${id}`)
            break
          }
          if (temClubeOrig) {
            ofertasClubeContadas++
            const nomeClube = indice.clubesNomes?.[o[4]]
            if (o[3] !== orig.vc || nomeClube !== orig.cl || (o[5] || '') !== (orig.cc ?? '') || (o[6] || '') !== (orig.cf ?? '')) {
              problemas.push(`dados de clube da oferta[${j}] divergem em ${id}`)
              break
            }
          }
        }
      }
    }
  }

  const serializado = JSON.stringify(indice) + '\n'
  const rawBytes = Buffer.byteLength(serializado, 'utf8')
  const gzipBytes = gzipSync(serializado, { level: 9 }).length
  if (gzipBytes > tetoGzipBytes) {
    problemas.push(`índice excede orçamento gzip: ${(gzipBytes / 1024).toFixed(1)} KB > ${(tetoGzipBytes / 1024).toFixed(1)} KB`)
  }

  return {
    problemas,
    stats: {
      produtos: indice.itens.length,
      produtosComClube: Object.keys(indice.clubes ?? {}).length,
      ofertasClube: ofertasClubeContadas,
      rawBytes,
      gzipBytes,
      rawKB: +(rawBytes / 1024).toFixed(1),
      gzipKB: +(gzipBytes / 1024).toFixed(1),
    },
  }
}
