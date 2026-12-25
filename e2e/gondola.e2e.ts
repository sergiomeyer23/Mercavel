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
