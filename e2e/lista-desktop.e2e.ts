import { join } from 'node:path'
import { expect, test } from 'playwright/test'
import { semearLista } from './apoio-lista-mobile'

// Regressão do desktop: a lista mobile (abaixo de 768px) não pode vazar para cá.
const PASTA = process.env.LISTA_SCREENSHOTS_DIR ?? join('playwright-report', 'lista-mobile')

test.use({ viewport: { width: 1440, height: 900 } })

test('1440x900: /lista mantém abas, formulário, cartões, cabeçalho e Mavi flutuante', async ({ page }) => {
  await semearLista(page)
  await page.goto('/lista')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)

  await expect(page.getByRole('heading', { name: 'Lista de compras' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Minha lista no mercado' })).toBeVisible()
  await expect(page.getByLabel('Produto', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Editar Arroz branco 5 kg' })).toBeVisible()
  await expect(page.locator('header').getByRole('link', { name: 'Lista · 11', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Abrir a Mavi para montar lista' })).toBeVisible()
  await expect(page.getByText('Total na gôndola')).toBeVisible()
  await expect(page.locator('[data-lista-mobile]')).toHaveCount(0)
  await page.screenshot({
    path: join(PASTA, process.env.LISTA_DESKTOP_ARQUIVO ?? '20_desktop-1440x900.png'),
    animations: 'disabled',
    caret: 'hide',
  })
})
