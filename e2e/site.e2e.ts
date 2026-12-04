import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'

// a base real, lida direto dos jsons, pra conferir as contas que a tela mostra
interface Preco {
  p: string
  m: string
  v: number
  a: 0 | 1
}
const lerJson = <T>(arquivo: string): T => JSON.parse(readFileSync(new URL(`../src/data/${arquivo}`, import.meta.url), 'utf8'))
const precos = lerJson<Preco[]>('prices.json')
const produtos = lerJson<{ id: string; n: string; b: string | null }[]>('products.json')
const mercados = lerJson<{ id: string; name: string }[]>('markets.json')
const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const emEstoque = (produtoId: string) => precos.filter((p) => p.p === produtoId && p.a === 1)
const ehChunkDeDados = (url: string) => /\/assets\/dados-[^/]+\.js$/.test(url)

test('a home carrega sem baixar a base de preços e a busca acha um produto', async ({ page }) => {
  const pedidos: string[] = []
  page.on('request', (r) => pedidos.push(r.url()))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Onde sua compra custa menos em Cascavel' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Produtos em destaque' })).toBeVisible()
  await expect(page.getByText(`${produtos.length} produtos`, { exact: false }).first()).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(pedidos.filter(ehChunkDeDados)).toEqual([])

  await page.getByRole('textbox', { name: 'Buscar produto' }).fill('arroz')
  await page.getByRole('button', { name: 'Buscar' }).click()
  await expect(page).toHaveURL(/\/busca\?q=arroz/)
  await expect(page.getByRole('heading', { name: 'Resultados pra "arroz"' })).toBeVisible()
  // mesma regra da busca: nome + marca, sem acento
  const esperados = produtos.filter((p) =>
    `${p.n} ${p.b ?? ''}`
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .includes('arroz'),
  ).length
  expect(esperados).toBeGreaterThan(0)
  await expect(page.getByText(`${esperados} produtos encontrados`)).toBeVisible()
  await expect(page.locator('a[href^="/produto/"]').first()).toBeVisible()
  // agora sim a base foi baixada
  expect(pedidos.some(ehChunkDeDados)).toBe(true)
})

test('a página de produto mostra a tabela de preços e o histórico', async ({ page }) => {
  const produto = produtos.find((p) => emEstoque(p.id).length >= 2)!
  const ofertas = emEstoque(produto.id).sort((a, b) => a.v - b.v)

  await page.goto(`/produto/${produto.id}`)
  await expect(page.getByRole('heading', { level: 1, name: produto.n })).toBeVisible()
  const tabela = page.locator('table').filter({ has: page.getByRole('columnheader', { name: 'fonte' }) })
  await expect(tabela).toBeVisible()
  await expect(tabela.locator('tbody tr')).toHaveCount(ofertas.length)
  await expect(tabela.locator('tbody tr').first()).toContainText(brl(ofertas[0].v))
  await expect(tabela.locator('tbody tr').first()).toContainText('menor preço')

  await expect(page.getByRole('heading', { name: /Histórico de preços/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /evolução do preço/ })).toBeVisible()
})

test('a cesta soma os itens, compara os mercados e sugere a divisão', async ({ page }) => {
  // dois produtos com estoque em pelo menos 2 mercados em comum
  let par: { a: string; b: string; comuns: string[] } | undefined
  for (let i = 0; i < produtos.length && !par; i++) {
    for (let j = i + 1; j < Math.min(produtos.length, i + 50) && !par; j++) {
      const ma = new Set(emEstoque(produtos[i].id).map((p) => p.m))
      const comuns = emEstoque(produtos[j].id)
        .map((p) => p.m)
        .filter((m) => ma.has(m))
      if (comuns.length >= 2) par = { a: produtos[i].id, b: produtos[j].id, comuns }
    }
  }
  expect(par).toBeDefined()
  const { a, b, comuns } = par!
  const preco = (produto: string, mercado: string) => emEstoque(produto).find((p) => p.m === mercado)!.v

  await page.goto(`/cesta?c=${encodeURIComponent(`${a}:2,${b}:1`)}`)
  await expect(page.getByRole('heading', { name: 'Compare sua cesta' })).toBeVisible()
  await expect(page.getByText('2 produtos · 3 itens')).toBeVisible()
  await expect(page.getByRole('link', { name: /Cesta \(3\)/ })).toBeVisible()

  const totais = page.getByRole('heading', { name: 'Total em cada supermercado' }).locator('..')
  for (const m of comuns) {
    const nome = mercados.find((x) => x.id === m)!.name
    const linha = totais.locator('li', { hasText: nome })
    await expect(linha).toContainText('cesta completa')
    await expect(linha).toContainText(brl(2 * preco(a, m) + preco(b, m)))
  }

  const menorA = Math.min(...emEstoque(a).map((p) => p.v))
  const menorB = Math.min(...emEstoque(b).map((p) => p.v))
  const dividida = page.getByRole('region', { name: /Cesta otimizada/ })
  await expect(dividida).toBeVisible()
  await expect(dividida).toContainText(brl(Math.round((2 * menorA + menorB) * 100) / 100))
})

test('rota inexistente mostra a página 404', async ({ page }) => {
  await page.goto('/essa-pagina-nao-existe')
  await expect(page.getByText('404')).toBeVisible()
  await expect(page.getByText('essa página não existe')).toBeVisible()
  await page.getByRole('link', { name: 'voltar pro início' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto('/produto/produto-que-nao-existe-zzzzzz')
  await expect(page.getByText('essa página não existe')).toBeVisible()
})
