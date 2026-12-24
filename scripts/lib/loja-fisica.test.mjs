// So entra preco de loja fisica de Cascavel, e leitura ruim nao substitui a ultima boa.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import { manterUltimaBoa, retratoDaPasta } from './guarda.mjs'
import { esquecerMercados } from './historico.mjs'
import { MERCADOS } from './mercados.mjs'
import { criarClienteVtex } from './vtex.mjs'

afterEach(() => vi.unstubAllGlobals())

const produto = (sku, preco, aVenda) => ({
  productName: `p${sku}`,
  items: [{ itemId: sku, ean: `78900000000${sku}`, sellers: [{ commertialOffer: { Price: preco, IsAvailable: aVenda } }] }],
})

test('Muffato: preco da loja 17, completa com a 22 e tira o que nenhuma vende', async () => {
  const lojas = {
    17: [produto('1', 5.1, true), produto('2', 0, false), produto('3', 0, false)],
    22: [produto('1', 5.2, true), produto('2', 7, true), produto('3', 0, false)],
  }
  const canaisPedidos = new Set()
  vi.stubGlobal('fetch', async (url) => {
    const busca = new URL(url).searchParams
    canaisPedidos.add(busca.get('sc'))
    const lista = lojas[busca.get('sc')] ?? []
    return Response.json(busca.get('_from') === '0' ? lista : [])
  })
  const itens = await criarClienteVtex(MERCADOS.muffato).varrerCategoria([1])
  expect(itens.map((i) => [i.sku, i.preco])).toEqual([['1', 5.1], ['2', 7]])
  expect([...canaisPedidos]).toEqual(['17', '22'])
})

const naSimulacao = () => [{ sku: '1', preco: 9, disponivel: true }, { sku: '2', preco: 8, disponivel: true }]

test('Festval: sem oferta de loja de Cascavel o preco do catalogo nao entra', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ items: [{ id: '1', availability: 'available', sellingPrice: 450 }] }))
  const itens = await criarClienteVtex(MERCADOS.festval).aplicarSimulacao(naSimulacao())
  expect(itens.map((i) => [i.sku, i.preco])).toEqual([['1', 4.5]])
})

test('simulacao que falha nao vira "sem estoque"', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 400 }))
  await expect(criarClienteVtex(MERCADOS.festval).aplicarSimulacao(naSimulacao())).rejects.toThrow(/sem resposta para 2/)
})

const arquivo = (n, coletadoEm) =>
  JSON.stringify({ coletadoEm, itens: Array.from({ length: n }, (_, i) => ({ ean: `${i}`, nome: 'x', preco: 1, disponivel: true })) })

test('trava por mercado: queda grande volta a ultima leitura boa, com a data dela', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'trava-'))
  await writeFile(join(pasta, 'a.json'), arquivo(10, '2026-12-23T09:00:00Z'))
  const anterior = await retratoDaPasta(pasta)

  await writeFile(join(pasta, 'a.json'), arquivo(8, '2026-12-24T09:00:00Z'))
  expect((await manterUltimaBoa(pasta, anterior)).caiu).toBe(false)

  await writeFile(join(pasta, 'a.json'), arquivo(0, '2026-12-24T09:00:00Z'))
  await writeFile(join(pasta, 'b.json'), arquivo(2, '2026-12-24T09:00:00Z'))
  expect(await manterUltimaBoa(pasta, anterior)).toEqual({ antes: 10, depois: 2, caiu: true })
  expect([...(await retratoDaPasta(pasta)).keys()]).toEqual(['a.json'])
  expect(await readFile(join(pasta, 'a.json'), 'utf8')).toContain('2026-12-23')
  await rm(pasta, { recursive: true })
})

test('historico do mercado que mudou de loja recomeca', () => {
  const antes = { p: { muffato: [['2026-12-20', 6.5]], festval: [['2026-12-20', 6]] }, q: { muffato: [['2026-12-20', 1]] } }
  expect(esquecerMercados(antes, ['muffato'])).toEqual({ p: { festval: [['2026-12-20', 6]] } })
})

test('o cache do Muffato nao herda o de Londrina', async () => {
  const fluxo = await readFile(new URL('../../.github/workflows/coletar-precos.yml', import.meta.url), 'utf8')
  const nome = fluxo.match(/mercado: muffato, parte: '1\/1', nome: ([\w-]+)/)[1]
  // restore-keys e' prefixo: 'catalogo-<nome>-' nao pode comecar pela chave antiga
  expect(`catalogo-${nome}-`.startsWith('catalogo-muffato-')).toBe(false)
})
