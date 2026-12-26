import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'

const produtos = JSON.parse(
  readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'),
) as { id: string }[]

test('lista genérica + conferência Gôndola × Caixa: fluxo completo com persistência local após reload (360px)', async ({
  page,
}) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })

  await page.setViewportSize({ width: 360, height: 800 })

  // Confirma que /lista abre instantaneamente sem baixar a base completa de produtos
  const scripts: Promise<string>[] = []
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') scripts.push(r.text().catch(() => ''))
  })
  const marcador = produtos[produtos.length - 1].id

  await page.goto('/lista')
  await page.waitForLoadState('networkidle')
  expect((await Promise.all(scripts)).some((js) => js.includes(marcador))).toBe(false)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 1. Monta lista livre (Enter adiciona e mantém foco)
  const campoProduto = page.getByLabel('Produto', { exact: true })
  await campoProduto.fill('Arroz 5kg')
  await campoProduto.press('Enter')
  await expect(campoProduto).toBeFocused()

  await campoProduto.fill('Leite Integral 1L')
  await page.getByLabel('Qtd').fill('3')
  await campoProduto.press('Enter')

  await campoProduto.fill('Pão francês')
  await campoProduto.press('Enter')

  // 2. Marca itens como pegos e anota preços na gôndola
  await page.getByLabel('Marcar Arroz 5kg como pego').check()
  await page.getByLabel('Preço na gôndola de Arroz 5kg').fill('24,90')

  await page.getByLabel('Marcar Leite Integral 1L como pego').check()
  await page.getByLabel('Preço na gôndola de Leite Integral 1L').fill('4,50')

  await page.getByLabel('Marcar Pão francês como pego').check()
  await page.getByLabel('Preço na gôndola de Pão francês').fill('8,00')

  // Subtotal na barra sticky: 24,90 + 3*4,50 (13,50) + 8,00 = 46,40
  await expect(page.getByText('Itens pegos (3/3)')).toBeVisible()
  await expect(page.getByText('R$ 46,40').first()).toBeVisible()

  // 3. Conferência no caixa com divergência
  await page.getByRole('button', { name: 'Fechar compra / Conferir no caixa' }).click()
  await expect(page.getByRole('heading', { name: 'Conferir no caixa (Gôndola × Caixa)' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // Seleciona mercado (Muffato)
  await page.getByRole('button', { name: 'Muffato', exact: true }).click()

  // Marca divergência no Leite Integral (gôndola 4,50 -> caixa 5,20 = +2,10 em 3 unidades)
  const linhaLeite = page.locator('li', { hasText: 'Leite Integral 1L' })
  await linhaLeite.getByRole('button', { name: 'Deu diferente no caixa' }).click()
  await linhaLeite.locator('input[id^="caixa-preco-"]').fill('5,20')

  await expect(linhaLeite).toContainText('+R$')
  await expect(linhaLeite).toContainText('2,10')
  await expect(page.getByText('R$ 48,50')).toBeVisible()
  await expect(page.getByText('1 item divergente')).toBeVisible()

  // 4. Salva compra e valida histórico após recarregar a página
  await page.getByRole('button', { name: 'Salvar compra' }).click()
  await expect(page.getByRole('heading', { name: 'Histórico de compras neste aparelho' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Super Muffato' })).toBeVisible()
  await expect(page.getByText('1 item deu diferente no caixa')).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: /Histórico salvo \(1\)/ }).click()
  await expect(page.getByRole('heading', { name: 'Super Muffato' })).toBeVisible()
  await expect(page.getByText('R$ 46,40')).toBeVisible()
  await expect(page.getByText('R$ 48,50')).toBeVisible()

  // 5. Reusar lista zera checks e traz preço anterior como referência
  await page.getByRole('button', { name: 'Reusar lista' }).click()
  await expect(page.getByText('Última compra: R$ 24,90')).toBeVisible()
  await expect(page.getByLabel('Marcar Arroz 5kg como pego')).not.toBeChecked()

  expect(erros).toEqual([])
})

test('unificação Cesta -> Lista: botão Lista no topo, comparar item individual, contador na aba e compatibilidade /cesta', async ({
  page,
}) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })

  // 1. Home em 360px mostra botão "Lista" no topo e abre /lista em "Minha lista no mercado"
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  const botaoLista = page.locator('header').getByRole('link', { name: /^Lista$/ })
  await expect(botaoLista).toBeVisible()
  await expect(botaoLista).toHaveAttribute('href', '/lista')
  await botaoLista.click()
  await expect(page).toHaveURL(/\/lista$/)
  await expect(page.getByRole('tab', { name: 'Minha lista no mercado' })).toHaveAttribute('aria-selected', 'true')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 2. Item na lista livre oferece atalho discreto para comparar preço individual em /busca?q=...
  const campoProduto = page.getByLabel('Produto', { exact: true })
  await campoProduto.fill('Arroz 5kg')
  await campoProduto.press('Enter')
  const linkComparar = page.getByRole('link', { name: 'Comparar preço de Arroz 5kg nos mercados' })
  await expect(linkComparar).toBeVisible()
  await expect(linkComparar).toHaveAttribute('href', '/busca?q=Arroz%205kg')
  await linkComparar.click()
  await expect(page).toHaveURL(/\/busca\?q=Arroz%205kg/)

  // 3. Adicionar produto pela busca -> contador no topo + aba "Comparar nos mercados (1)" com comparador completo
  await page.getByRole('button', { name: '+ lista' }).first().click()
  await expect(page.locator('header').getByRole('link', { name: 'Lista (1)' })).toBeVisible()
  await page.locator('header').getByRole('link', { name: 'Lista (1)' }).click()
  await expect(page).toHaveURL(/\/lista$/)
  const abaComparar = page.getByRole('tab', { name: 'Comparar nos mercados (1)' })
  await expect(abaComparar).toBeVisible()
  await abaComparar.click()
  await expect(page.getByRole('heading', { name: 'Compare sua lista nos mercados' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Total em cada supermercado' })).toBeVisible()
  await expect(page.getByRole('region', { name: /Lista otimizada/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 4. Desktop (1280px): /cesta puro e /cesta?i=... redirecionam para /lista?aba=comparar sem 404
  await page.setViewportSize({ width: 1280, height: 800 })
  const resCesta = await page.goto('/cesta')
  expect(resCesta?.status()).toBe(200)
  await expect(page).toHaveURL(/\/lista\?aba=comparar/)
  await expect(page.getByRole('tab', { name: /Comparar nos mercados/ })).toHaveAttribute('aria-selected', 'true')

  const primeiroId = produtos[0].id
  const resComp = await page.goto(`/cesta?i=${encodeURIComponent(`${primeiroId}:2`)}`)
  expect(resComp?.status()).toBe(200)
  await expect(page).toHaveURL(/\/lista\?.*aba=comparar/)
  await expect(page.getByRole('tab', { name: 'Comparar nos mercados (2)' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Total em cada supermercado' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  expect(erros).toEqual([])
})
