import { expect, test } from 'playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('Mavi aparece na home, monta a lista no celular e mostra total com fonte e data', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Bora montar sua lista?' })).toBeVisible()
  await page.getByRole('button', { name: 'Montar com a Mavi' }).click()

  const dialogo = page.getByRole('dialog', { name: 'Mavi, assistente de compras do Mercavel' })
  await expect(dialogo).toBeVisible()
  await dialogo
    .getByLabel('Sua lista ou pergunta para a Mavi')
    .fill('arroz 5kg, feijão carioca 1kg, 2 leites, café 500g')
  await dialogo.getByRole('button', { name: 'Enviar' }).click()

  await expect(dialogo.getByRole('button', { name: 'Minha lista (4)' })).toBeVisible()
  await dialogo.getByRole('button', { name: 'Minha lista (4)' }).click()

  await expect(dialogo.getByRole('heading', { name: 'Minha lista (4)' })).toBeVisible()
  await expect(dialogo.getByText('Total por mercado')).toBeVisible()
  await expect(dialogo.getByText(/Mais barato:/)).toBeVisible()
  await expect(dialogo.getByText(/Fonte:/).first()).toBeVisible()
  await expect(dialogo.getByText(/coletado em/).first()).toBeVisible()
  await expect(dialogo.getByRole('link', { name: 'Ver comparação completa' })).toBeVisible()

  const cesta = await page.evaluate(() => JSON.parse(localStorage.getItem('cesta') ?? '[]') as unknown[])
  expect(cesta.length).toBeGreaterThan(0)
})
