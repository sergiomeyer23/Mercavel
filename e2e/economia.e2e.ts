import { expect, test } from 'playwright/test'

let erros: string[] = []
test.beforeEach(({ page }) => {
  erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
})
test.afterEach(() => { expect(erros).toEqual([]) })

test('Baixou de verdade: lista, filtro e texto do WhatsApp', async ({ page }) => {
  await page.goto('/quedas')
  await expect(page.getByRole('heading', { name: 'Baixou de verdade', level: 1 })).toBeVisible()
  const titulo = page.getByRole('heading', { name: /^Todas as quedas/ })
  // numa semana sem queda nenhuma a página mostra o aviso, e não há o que filtrar
  if ((await titulo.count()) === 0) return
  const href = await page.getByRole('link', { name: /Mandar no WhatsApp/ }).getAttribute('href')
  expect(decodeURIComponent(href!)).toContain('https://www.mercavel.com.br/quedas')
  const mercado = page.getByRole('combobox', { name: 'mercado' })
  const opcao = (await mercado.locator('option').nth(1).textContent())!
  await mercado.selectOption({ index: 1 })
  await expect(titulo).toContainText(opcao.match(/\(\d+\)$/)![0])
})

test('acompanhar um preço: fica guardado, aparece no topo e avisa quando chega no valor', async ({ page }) => {
  await page.goto('/quedas')
  await page.goto((await page.locator('main a[href^="/produto/"]').first().getAttribute('href')) ?? '/produto/x')
  await page.getByRole('button', { name: /^Acompanhar o preço/ }).click()
  await expect(page.getByRole('button', { name: /^Acompanhar o preço/ })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await page.getByRole('link', { name: 'preços que você acompanha' }).click()
  await expect(page.getByText('Nenhum chegou no preço ainda', { exact: false })).toBeVisible()
  await page.getByRole('textbox', { name: /^quanto quer pagar/ }).fill('9999')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Um produto chegou no preço que você queria.')).toBeVisible()
  await expect(page.getByRole('link', { name: /1 no preço/ })).toBeVisible()
  await page.getByRole('button', { name: /^parar de acompanhar/ }).click()
  await expect(page.getByRole('link', { name: 'Ver o que baixou esta semana' })).toBeVisible()
})

test('meu remédio: soma a lista e nenhum pedido depois da busca diz qual é o remédio', async ({ page }) => {
  const pedidos: string[] = []
  page.on('request', (r) => pedidos.push(r.url()))
  await page.goto('/medivel/meus-remedios')
  await page.getByRole('searchbox', { name: 'nome do remédio' }).fill('losartana 50mg')
  await page.getByRole('button', { name: /^adicionar / }).first().click()
  await expect(page.getByRole('heading', { name: 'Sua conta do mês' })).toBeVisible()
  const ean = await page.evaluate(() => JSON.parse(localStorage.getItem('medivel-meus-remedios')!)[0].ean as string)
  expect(pedidos.some((u) => u.includes(ean))).toBe(false)
  pedidos.length = 0
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sua conta do mês' })).toBeVisible()
  expect(pedidos.some((u) => u.includes(ean) || /losartana/i.test(u))).toBe(false)
  await page.getByRole('button', { name: 'Apagar a lista toda' }).click()
  await expect(page.getByText('Sua lista está vazia.', { exact: false })).toBeVisible()
})

test('as páginas novas não estouram na tela do celular', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  for (const caminho of ['/quedas', '/acompanhando', '/medivel/meus-remedios']) {
    await page.goto(caminho)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  }
})

test('no computador de 1280 o topo cabe inteiro, mesmo com o aviso de preço', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/quedas')
  await page.goto((await page.locator('main a[href^="/produto/"]').first().getAttribute('href')) ?? '/produto/x')
  await page.getByRole('button', { name: /^Acompanhar o preço/ }).click()
  await page.goto('/acompanhando')
  await page.getByRole('textbox', { name: /^quanto quer pagar/ }).fill('9999')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: /1 no preço/ })).toBeVisible()
  const cesta = (await page.getByRole('link', { name: /^Cesta/ }).boundingBox())!
  expect(cesta.x + cesta.width).toBeLessThanOrEqual(1280)
  // o menu não passa por cima do logo nem da busca
  const menu = (await page.locator('header nav').boundingBox())!
  const busca = (await page.locator('header input[type=search]').boundingBox())!
  expect(menu.x + menu.width).toBeLessThanOrEqual(busca.x)
})
