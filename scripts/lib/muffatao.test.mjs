// Dados inventados: nenhum nome ou preço daqui é da loja.
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { montarCortes } from './carnes.mjs'
import { marcasConhecidas } from './casar-por-nome.mjs'
import { MERCADOS, ORDEM_DOS_MERCADOS } from './mercados.mjs'
import {
  Bloqueado,
  casarMuffatao,
  escreverArquivo,
  itemDoMarkdown,
  itensDoCatalogo,
  leitor,
  lerArquivo,
  lerLoja,
  linkDoSlug,
  planejar,
  quedaSuspeita,
  slugsDoSitemap,
} from './muffatao.mjs'

const AGORA = new Date('2026-12-25T12:00:00Z')
const HOJE = '2026-12-25T06:00:00Z'
const item = (slug, extra = {}) => ({
  slug, nome: slug, preco: 10, estoque: true, porKg: false, categoria: 'Mercearia', marca: null, lidoEm: HOJE, ...extra,
})
const mapa = (...itens) => new Map(itens.map((i) => [i.slug, i]))
const md = (preco = 'R$ 1.234,50', resto = '') =>
  `---\ncanonical: "x"\n---\n# Item Teste\n\n- Preço: ${preco}\n- Disponibilidade: em estoque\n- Categoria: Arroz\n- Marca: Teste\n${resto}`
const sitemap = (slugs) => slugs.map((s) => `<loc>https://loja.exemplo/p/${s}</loc>`).join('')

// loja de mentira: responde pelo endereço, com o status que o teste pedir
const loja = (slugs, resposta = () => [200, md('R$ 9,00')]) => {
  const pedidos = []
  const buscar = async (url) => {
    pedidos.push(url)
    const [status, corpo] = url.endsWith('sitemap.xml') ? [200, sitemap(slugs)] : resposta(url)
    return { status, headers: new Headers(), text: async () => corpo }
  }
  return { pedidos, baixar: leitor({ buscar, esperar: async () => {} }) }
}

describe('leitura do Muffatão', () => {
  it('lê o .md sem estimar nada e desconfia de campo novo', () => {
    expect(itemDoMarkdown(md('R$ 1.234,50 por kg'))).toMatchObject({ preco: 1234.5, porKg: true, estoque: true, suspeito: false })
    expect(itemDoMarkdown(md('a consultar'))).toMatchObject({ preco: null, suspeito: true })
    expect(itemDoMarkdown(md('R$ 2,00', '- Preço no clube: R$ 1,00\n'))).toMatchObject({ preco: 2, suspeito: true })
    expect(itemDoMarkdown(md('R$ 2,00', '\n## Descrição\n- Preço: R$ 1,00\n')).preco).toBe(2)
  })

  it('só pega produto do sitemap', () => {
    const xml = '<loc>https://x/cat/a</loc><loc>https://x/p/Arroz-1&amp;2</loc><loc>https://x/p/Arroz-1&amp;2</loc>'
    expect(slugsDoSitemap(xml)).toEqual(['Arroz-1&2'])
    expect(() => slugsDoSitemap('<html/>')).toThrow()
  })

  it('arquivo versionado volta igual', () => {
    const itens = mapa(item('b', { porKg: true, estoque: false }), item('a'))
    expect(lerArquivo(escreverArquivo(itens))).toEqual(itens)
    expect(() => lerArquivo('{}')).toThrow()
  })

  it('planeja os comparados primeiro e 1/7 do resto, os novos na frente', () => {
    const slugs = Array.from({ length: 16 }, (_, i) => `s${i}`)
    const itens = mapa(...slugs.slice(1).map((s, i) => item(s, { lidoEm: `2026-12-${String(24 - i).padStart(2, '0')}T00:00:00Z` })))
    const plano = planejar(itens, slugs, new Set([linkDoSlug('s3')]))
    expect(plano.comparados).toEqual(['s3'])
    expect(plano.fatia).toEqual(['s0', 's15', 's14'])
  })

  it('a guarda compara só o relido e esquece leitura vencida', () => {
    const antes = mapa(...Array.from({ length: 40 }, (_, i) => item(`s${i}`)))
    const relidos = [...antes.keys()].slice(0, 30)
    const depois = new Map(antes)
    for (const s of relidos.slice(0, 10)) depois.set(s, item(s, { estoque: false }))
    expect(quedaSuspeita(antes, depois, relidos, AGORA)).toContain('20 de 30')
    expect(quedaSuspeita(antes, antes, relidos, AGORA)).toBeNull()
    expect(quedaSuspeita(antes, depois, relidos, new Date('2026-12-30T00:00:00Z'))).toBeNull()
  })

  const slugs = Array.from({ length: 14 }, (_, i) => `s${i}`)
  const anteriores = mapa(...slugs.map((s) => item(s)))
  const comparados = new Set(slugs.slice(0, 7).map(linkDoSlug))
  const ler = (l) => lerLoja({ anteriores, comparados, baixar: l.baixar, agora: () => AGORA })

  it('grava a leitura boa e conta o que mudou', async () => {
    const { itens, resumo } = await ler(loja(slugs))
    expect(resumo).toMatchObject({ comparados: 7, planejados: 8, lidos: 8, emEstoque: 8, precosMudaram: 8, bloqueio: null, gravado: true })
    expect(itens.get('s0')).toMatchObject({ preco: 9, lidoEm: '2026-12-25T12:00:00Z' })
    expect(itens.get('s13').preco).toBe(10)
  })

  it.each([403, 401, 406, 451])('recusa %i: para na hora e não grava', async (status) => {
    const l = loja(slugs, () => [status, ''])
    const { itens, resumo } = await ler(l)
    expect(itens).toBeNull()
    expect(resumo.bloqueio).toContain(String(status))
    expect(l.pedidos).toHaveLength(2)
  })

  it('tela da Cloudflare e 429 que persiste também são recusa', async () => {
    await expect(loja(slugs, () => [200, '<title>Just a moment...</title>']).baixar('u')).rejects.toBeInstanceOf(Bloqueado)
    const l = loja(slugs, () => [429, ''])
    await expect(l.baixar('u')).rejects.toBeInstanceOf(Bloqueado)
    expect(l.pedidos).toHaveLength(4)
  })

  it('5 erros seguidos param sem gravar', async () => {
    const l = loja(slugs, () => [400, ''])
    const { itens, resumo } = await ler(l)
    expect(itens).toBeNull()
    expect(resumo).toMatchObject({ erros: 5, bloqueio: null, gravado: false })
    expect(l.pedidos).toHaveLength(6)
  })

  it('produto que saiu da loja sai do arquivo', async () => {
    const { itens, resumo } = await ler(loja(slugs, (url) => (url.includes('/s0.md') ? [404, ''] : [200, md()])))
    expect(resumo.sumiram).toBe(1)
    expect(itens.has('s0')).toBe(false)
  })
})

describe('Muffatão na base', () => {
  it('só à venda entra; vencido fica marcado, por kg não vira produto, açougue vira carne', () => {
    const itens = itensDoCatalogo(
      mapa(
        item('fora', { estoque: false }),
        item('velho', { lidoEm: '2026-12-20T00:00:00Z' }),
        item('Bisteca Bovina', { porKg: true, categoria: 'Bovinos', preco: 40 }),
      ),
      AGORA,
    )
    expect(itens.map((i) => [i.nome, i.vencido, i.semEan ?? false])).toEqual([['velho', true, false], ['Bisteca Bovina', false, true]])
    const [corte] = montarCortes({ muffatao: itens.filter((i) => !i.vencido) })
    expect(corte).toMatchObject({ animal: 'Boi', corte: 'Bisteca' })
    expect(corte.ofertas[0]).toMatchObject({ mercado: 'muffatao', precoKg: 40, coletadoEm: HOJE })
  })

  const tam = { tipo: 'massa', valor: 1000 }
  const meu = (ean, nome) => ({ ean, nome, marca: 'Camil', tamanho: tam })

  it('casa com o produto pronto, e o parecido que sobra não vira duplicata', () => {
    const { noProduto, novos } = casarMuffatao({
      produtos: [{ id: 'p1', nome: 'Arroz Parboilizado Camil 1kg', marca: 'Camil', tamanho: tam }],
      sobras: [
        { mercado: 'irani', ean: 'i1', nome: 'Feijão Preto Camil 1kg', marca: 'Camil', tamanho: tam },
        { mercado: 'riviera', ean: 'r1', nome: 'Arroz Parboilizado Camil 1kg', marca: 'Camil', tamanho: tam },
      ],
      muffatao: [meu('m1', 'Arroz Parboilizado Camil 1kg'), meu('m2', 'Arroz Camil Parboilizado 1kg'), meu('m3', 'Feijão Preto Camil 1kg')],
    })
    // m1 e m2 empatam no produto p1: não casa, e nenhum dos dois cria outro produto com o r1
    expect(noProduto).toEqual([])
    expect(novos.map((g) => g.map((i) => i.ean).sort())).toEqual([['i1', 'm3']])
  })

  it('não confunde Muffatão com Muffato', () => {
    expect(ORDEM_DOS_MERCADOS.at(-1)).toBe('muffatao')
    expect(MERCADOS.muffatao.site).not.toContain('supermuffato')
    expect(marcasConhecidas(['Muffatão', 'Muffato', 'Camil']).size).toBe(1)
  })
})

// o montar de verdade, numa cópia vazia do projeto: o que acontece com os outros quando o Muffatão falha
describe('montar-base com o Muffatão', () => {
  const raiz = fileURLToPath(new URL('../..', import.meta.url))
  const produto = (ean, nome, preco) => ({ ean, nome, marca: 'Camil', preco, disponivel: true, medida: 'un', caminho: '/Mercearia/', link: null })
  const agora = new Date().toISOString()

  async function montar(arquivoDoMuffatao) {
    const pasta = await mkdtemp(join(tmpdir(), 'muffatao-'))
    try {
      await cp(join(raiz, 'scripts'), join(pasta, 'scripts'), { recursive: true })
      for (const d of ['src/data', 'dados/catalogo/muffato', 'dados/catalogo/festval']) await mkdir(join(pasta, d), { recursive: true })
      for (const [mercado, preco] of [['muffato', 10], ['festval', 11]]) {
        const itens = [produto('7891', 'Arroz Camil 1kg', preco), produto('7892', 'Feijão Camil 1kg', preco)]
        itens[0].disponivel = itens[1].disponivel = true
        await writeFile(join(pasta, 'dados/catalogo', mercado, 'x.json'), JSON.stringify({ coletadoEm: agora, itens }))
      }
      if (arquivoDoMuffatao !== undefined) await writeFile(join(pasta, 'dados/muffatao.json'), arquivoDoMuffatao)
      execFileSync('node', ['scripts/montar-base.mjs'], { cwd: pasta, stdio: 'ignore' })
      const ler = async (f) => JSON.parse(await readFile(join(pasta, 'src/data', f), 'utf8'))
      return { precos: await ler('prices.json'), produtos: await ler('products.json'), coletas: await ler('coletas.json') }
    } finally {
      await rm(pasta, { recursive: true, force: true })
    }
  }

  it('entra só acrescentando; ausente, vencido ou estragado, ele sai e o resto fica igual', async () => {
    const arquivo = (lidoEm) => escreverArquivo(mapa(item('arroz', { nome: 'Arroz Camil 1kg', preco: 9, marca: 'Camil', lidoEm })))
    const com = await montar(arquivo(agora))
    const sem = await montar(undefined)
    expect(com.precos.filter((p) => p.m !== 'muffatao')).toEqual(sem.precos)
    expect(com.produtos).toEqual(sem.produtos)
    expect(com.precos.filter((p) => p.m === 'muffatao')).toMatchObject([{ v: 9, d: agora, l: '/p/arroz' }])
    expect(com.coletas.muffatao).toBe(agora)
    for (const ruim of [arquivo('2026-01-01T00:00:00Z'), 'isto não é json']) {
      const base = await montar(ruim)
      expect(base.precos).toEqual(sem.precos)
      expect(base.coletas.muffatao).toBeUndefined()
    }
  }, 60000)
})
