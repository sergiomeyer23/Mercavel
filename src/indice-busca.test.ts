import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clubeDoPreco, precoEfetivo, precosComClube, precosDisponiveis } from './calculos'
import type { ModoClube } from './calculos'
import { casaNoNome, cortesDaBusca } from './carnes'
import { expandirPrecos, expandirProdutos } from './compacto'
import type { PrecoCompacto, ProdutoCompacto } from './compacto'
import { buscarNoIndice, parsearTextoIndiceBusca, resolverExibicaoItem } from './indice-busca'
import type { OrdemBusca } from './indice-busca'
import { produtoNoServidor } from './servidor'
import { semAcento } from './utils'
import { montarIndiceBusca, TETO_GZIP_BYTES, validarIndiceBusca } from '../scripts/lib/indice-busca.mjs'

const lerJson = <T>(caminhoRel: string): T =>
  JSON.parse(readFileSync(new URL(caminhoRel, import.meta.url), 'utf8'))

const produtosCompactos = lerJson<ProdutoCompacto[]>('./data/products.json')
const precosCompactos = lerJson<PrecoCompacto[]>('./data/prices.json')
const coletas = lerJson<Record<string, string>>('./data/coletas.json')
const textoIndicePublicado = readFileSync(new URL('../public/dados/busca-indice.json', import.meta.url), 'utf8')
const indiceBrutoPublicado = JSON.parse(textoIndicePublicado)

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const produtosReais = expandirProdutos(produtosCompactos)
const precosReais = expandirPrecos(precosCompactos, coletas)
const precosPorProdutoReal = new Map<string, typeof precosReais>()
for (const p of precosReais) {
  const lista = precosPorProdutoReal.get(p.productId)
  if (lista) lista.push(p)
  else precosPorProdutoReal.set(p.productId, [p])
}

const indice = parsearTextoIndiceBusca(textoIndicePublicado)

function buscaLegada(q: string, modoClube: ModoClube, categoria: string, ordem: OrdemBusca) {
  const palavras = semAcento(q.trim()).split(/\s+/).filter(Boolean)
  const cortesDoNome = cortesDaBusca(q)
  const doNome = produtosReais.filter((p) => {
    const texto = semAcento(`${p.name} ${p.brand}`)
    return palavras.every((w) => casaNoNome(texto, w, cortesDoNome.length > 0))
  })
  const achados =
    modoClube === 'so-clube'
      ? doNome.filter((p) => precosComClube(precosPorProdutoReal.get(p.id), modoClube).length > 0)
      : doNome
  const filtrados = (categoria === 'todas' ? achados : achados.filter((p) => p.categoryId === categoria)).map((p) => {
    const ps = precosComClube(precosPorProdutoReal.get(p.id), modoClube)
    return {
      id: p.id,
      name: p.name,
      menor: ps[0] ? precoEfetivo(ps[0], modoClube) : null,
      n: precosDisponiveis(precosPorProdutoReal.get(p.id)).length,
    }
  })
  filtrados.sort((a, b) => {
    if ((a.menor === null) !== (b.menor === null)) return a.menor === null ? 1 : -1
    if (ordem === 'menor') return (a.menor ?? 0) - (b.menor ?? 0)
    if (ordem === 'relevancia' && a.n !== b.n) return b.n - a.n
    if (ordem === 'nome') return a.name.localeCompare(b.name, 'pt-BR')
    return 0
  })
  return { achados: achados.map((p) => p.id), filtrados: filtrados.map((f) => f.id) }
}

describe('validação automática do índice compacto publicado', () => {
  it('valida todos os itens contra a base de origem, resolve todas as páginas /produto/[id] e respeita o teto de 300 KB gzip', () => {
    const { problemas, stats } = validarIndiceBusca(
      indiceBrutoPublicado,
      produtosCompactos,
      precosCompactos,
      coletas,
      // O arquivo é uma foto do dia da coleta: conferir com o relógio de hoje acusaria como vazamento
      // toda oferta que venceu depois de publicada. O vencimento posterior é garantido no teste abaixo.
      { tetoGzipBytes: TETO_GZIP_BYTES, agora: new Date(indiceBrutoPublicado.geradoEm) },
    )
    expect(problemas).toEqual([])
    expect(stats).not.toBeNull()
    expect(stats!.produtos).toBe(produtosCompactos.length)
    expect(stats!.gzipBytes).toBeLessThanOrEqual(TETO_GZIP_BYTES)

    // Confirma que 100% dos IDs do índice resolvem na rota /produto/[id]
    for (const item of indice.itens) {
      expect(produtoNoServidor(item.id)?.id, item.id).toBe(item.id)
    }
  })

  it('nenhuma oferta de clube vencida do índice publicado vaza na exibição, hoje ou no dia seguinte a cada validade', () => {
    const itensComClube = indice.itens.filter((item) => item.ofertasClube)
    const validades = itensComClube.flatMap((item) => item.ofertasClube!.flatMap((o) => o.club?.until ?? []))
    const diaSeguinte = (dia: string) =>
      new Date(Date.parse(`${dia}T12:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

    for (const dia of new Set([hoje, ...validades.map(diaSeguinte)])) {
      const precosDoDia = expandirPrecos(precosCompactos, coletas, new Date(`${dia}T12:00:00Z`))
      for (const item of itensComClube) {
        const daBase = precosDoDia.filter((p) => p.productId === item.id)
        const clubesDaBase = precosComClube(daBase, 'so-clube')
        for (const modo of ['todos', 'so-clube', 'sem-clube'] as const) {
          const exib = resolverExibicaoItem(item, modo, dia)
          const comparaveis = precosComClube(daBase, modo === 'sem-clube' ? 'sem-clube' : 'todos')
          const destaque = modo === 'so-clube' ? (clubesDaBase[0] ?? comparaveis[0]) : comparaveis[0]
          const rotulo = `${item.id} [${modo}] em ${dia}`
          expect(exib.temClubeValido, rotulo).toBe(clubesDaBase.length > 0)
          expect(exib.destaque?.preco, rotulo).toBe(destaque && precoEfetivo(destaque, modo))
          expect(exib.destaque?.clube ?? null, rotulo).toEqual(destaque ? clubeDoPreco(destaque, modo) : null)
        }
      }
    }
  })

  it('o validador continua acusando bloco de clube em item sem oferta de clube na base', () => {
    const posicao = indice.itens.findIndex((item) => !item.ofertasClube && item.qtdMercados > 0)
    const adulterado = {
      ...indiceBrutoPublicado,
      clubes: { ...indiceBrutoPublicado.clubes, [String(posicao)]: [[0, 10, '', 5, 0, '', '']] },
    }
    const { problemas } = validarIndiceBusca(adulterado, produtosCompactos, precosCompactos, coletas, {
      agora: new Date(indiceBrutoPublicado.geradoEm),
    })
    expect(problemas).toEqual([`bloco de clube indevido em ${indice.itens[posicao].id}`])
  })

  it('rejeita payloads corrompidos, truncados ou de versão incompatível', () => {
    expect(() => parsearTextoIndiceBusca('{invalido')).toThrow('indice_json_corrompido')
    expect(() => parsearTextoIndiceBusca('null')).toThrow('indice_invalido')
    expect(() => parsearTextoIndiceBusca(JSON.stringify({ ...indiceBrutoPublicado, v: 99 }))).toThrow(
      'indice_versao_incompativel',
    )
    expect(() =>
      parsearTextoIndiceBusca(JSON.stringify({ ...indiceBrutoPublicado, itens: [['so-um-campo']] })),
    ).toThrow('indice_item_invalido_0')
  })
})

describe('matriz de paridade dos 3 modos de clube (preço, mercado, data e selo)', () => {
  const itemPorId = new Map(indice.itens.map((it) => [it.id, it]))

  // Localiza exemplos reais na base para os 4 cenários obrigatórios
  const semClube = produtosReais.find((p) => {
    const ps = precosDisponiveis(precosPorProdutoReal.get(p.id))
    return ps.length >= 2 && ps.every((x) => !x.club)
  })!

  const clubeVencendo = produtosReais.find((p) => {
    const normais = precosDisponiveis(precosPorProdutoReal.get(p.id))
    const clubes = precosComClube(precosPorProdutoReal.get(p.id), 'so-clube')
    return normais.length >= 2 && clubes.length >= 1 && clubes[0].club!.price < normais[0].price
  })!

  const clubeNaoVencendo = produtosReais.find((p) => {
    const normais = precosDisponiveis(precosPorProdutoReal.get(p.id))
    const clubes = precosComClube(precosPorProdutoReal.get(p.id), 'so-clube')
    return normais.length >= 2 && clubes.length >= 1 && clubes[0].club!.price >= normais[0].price
  })!

  const clubeComCondicao = produtosReais.find((p) => {
    const clubes = precosComClube(precosPorProdutoReal.get(p.id), 'so-clube')
    return clubes.some((c) => Boolean(c.club?.condition))
  })!

  const cenarios = [
    { nome: 'produto sem clube', produto: semClube },
    { nome: 'clube vencendo o menor normal', produto: clubeVencendo },
    { nome: 'clube não vencendo o menor normal', produto: clubeNaoVencendo },
    { nome: 'clube com limite ou quantidade mínima', produto: clubeComCondicao },
  ]

  const modos: ModoClube[] = ['todos', 'so-clube', 'sem-clube']

  for (const { nome, produto } of cenarios) {
    // A base é uma coleta real: um cenário (ex.: clube com condição) pode não
    // existir no dia. Sem exemplo real, pula em vez de quebrar a suíte inteira.
    const teste = produto ? it : it.skip
    teste(`paridade total nos 3 modos para: ${nome}`, () => {
      expect(produto, nome).toBeDefined()
      const item = itemPorId.get(produto.id)!
      expect(item).toBeDefined()
      const listaReal = precosPorProdutoReal.get(produto.id) ?? []

      for (const modo of modos) {
        const exib = resolverExibicaoItem(item, modo, hoje)
        const modoComp: ModoClube = modo === 'sem-clube' ? 'sem-clube' : 'todos'
        const precosComp = precosComClube(listaReal, modoComp)
        const precosSoClube = precosComClube(listaReal, 'so-clube')
        const destaqueReal = modo === 'so-clube' ? (precosSoClube[0] ?? precosComp[0]) : precosComp[0]
        const clubeReal = destaqueReal ? clubeDoPreco(destaqueReal, modo) : null
        const valorReal = destaqueReal ? precoEfetivo(destaqueReal, modo) : undefined
        const maiorReal = precosComp.length > 0 ? precoEfetivo(precosComp[precosComp.length - 1], modoComp) : null

        expect(exib.temClubeValido, `${nome} [${modo}] temClubeValido`).toBe(precosSoClube.length > 0)
        expect(exib.qtdMercados, `${nome} [${modo}] qtdMercados`).toBe(precosComp.length)
        expect(exib.destaque?.preco, `${nome} [${modo}] preço`).toBe(valorReal)
        expect(exib.destaque?.precoNormal, `${nome} [${modo}] preço normal`).toBe(destaqueReal?.price)
        expect(exib.destaque?.marketId, `${nome} [${modo}] mercado`).toBe(destaqueReal?.marketId)
        expect(exib.destaque?.coletadoEm.slice(0, 10), `${nome} [${modo}] data`).toBe(
          destaqueReal?.collectedAt.slice(0, 10),
        )
        expect(exib.destaque?.clube ?? null, `${nome} [${modo}] selo/condição`).toEqual(clubeReal)
        expect(exib.maiorComparacao, `${nome} [${modo}] maior preço`).toBe(maiorReal)
      }
    })
  }

  it('expira automaticamente oferta de clube vencida quando o índice fica em cache de um dia para o outro', () => {
    const miniProdutos: ProdutoCompacto[] = [
      { id: 'cafe-teste-1', n: 'Café Teste 500g', b: 'Marca', q: 500, u: 'G', t: '500 g', c: 'cat-mercearia', s: null },
    ]
    const miniPrecos: PrecoCompacto[] = [
      { p: 'cafe-teste-1', m: 'festval', v: 20, a: 1, l: null, k: null, vc: 15, cl: 'Clube Festval', cc: 'limite de 2', cf: '2026-12-26' },
      { p: 'cafe-teste-1', m: 'irani', v: 18, a: 1, l: null, k: null },
    ]
    const miniColetas = { festval: '2026-12-25T16:00:00Z', irani: '2026-12-26T15:00:00Z' }
    const bruto = montarIndiceBusca(miniProdutos, miniPrecos, miniColetas, new Date('2026-12-26T12:00:00Z'))
    const idx = parsearTextoIndiceBusca(JSON.stringify(bruto))
    const item = idx.itens[0]

    // Em 26/12: clube do Festval (15,00) vence Irani (18,00) e exibe data do Festval (25/12)
    const noDia = resolverExibicaoItem(item, 'todos', '2026-12-26')
    expect(noDia.temClubeValido).toBe(true)
    expect(noDia.destaque?.preco).toBe(15)
    expect(noDia.destaque?.marketId).toBe('festval')
    expect(noDia.destaque?.coletadoEm.slice(0, 10)).toBe('2026-12-25')
    expect(noDia.destaque?.clube?.name).toBe('Clube Festval')

    // Em 27/12 (cache do dia anterior): oferta vence, Irani (18,00) vira destaque com data de 26/12
    const diaSeguinte = resolverExibicaoItem(item, 'todos', '2026-12-27')
    expect(diaSeguinte.temClubeValido).toBe(false)
    expect(diaSeguinte.destaque?.preco).toBe(18)
    expect(diaSeguinte.destaque?.marketId).toBe('irani')
    expect(diaSeguinte.destaque?.coletadoEm.slice(0, 10)).toBe('2026-12-26')
    expect(diaSeguinte.destaque?.clube).toBeNull()
  })
})

describe('conjunto dourado de consultas: paridade exata entre índice compacto e base completa', () => {
  const consultasDouradas = [
    { rotulo: 'marca + produto (arroz tio joao)', q: 'arroz tio joao' },
    { rotulo: 'marca + produto (cafe pilao)', q: 'cafe pilao' },
    { rotulo: 'sem acento (acucar)', q: 'acucar' },
    { rotulo: 'sem acento (agua sanitaria)', q: 'agua sanitaria' },
    { rotulo: 'com tamanho (arroz 5kg)', q: 'arroz 5kg' },
    { rotulo: 'com tamanho (refrigerante 2l)', q: 'refrigerante 2l' },
    { rotulo: 'sinônimo local de carne (contra file)', q: 'contra file' },
    { rotulo: 'sinônimo local de carne (carne moida)', q: 'carne moida' },
    { rotulo: 'sem resultado (termo inexistente)', q: 'xzqproduto-inexistente-999' },
  ]

  const modos: ModoClube[] = ['todos', 'so-clube', 'sem-clube']
  const ordens: OrdemBusca[] = ['relevancia', 'menor', 'nome']

  for (const { rotulo, q } of consultasDouradas) {
    it(`paridade total em ${rotulo}`, () => {
      for (const modo of modos) {
        for (const ordem of ordens) {
          const legado = buscaLegada(q, modo, 'todas', ordem)
          const leve = buscarNoIndice(indice, { q, modoClube: modo, categoria: 'todas', ordem, hoje })
          expect(
            leve.achados.map((i) => i.id),
            `${rotulo} [${modo}/${ordem}] achados`,
          ).toEqual(legado.achados)
          expect(
            leve.filtrados.map((f) => f.item.id),
            `${rotulo} [${modo}/${ordem}] filtrados`,
          ).toEqual(legado.filtrados)
        }
      }
    })
  }
})
