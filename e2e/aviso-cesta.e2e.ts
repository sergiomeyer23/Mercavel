import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'

const produtos = JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8')) as { id: string; n: string }[]
// um nome comprido de verdade (mais longo que 3 em cada 4 da base)
const exemplo = [...produtos].sort((a, b) => a.n.length - b.n.length)[Math.floor(produtos.length * 0.75)]

test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true })

test('no celular o aviso da comparação não corta o texto e o "Ver comparação" dá pra tocar', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-02T12:00:00-03:00') })
  await page.goto(`/produto/${exemplo.id}`)
  await page.waitForLoadState('networkidle')
  // relógio parado: com a máquina lenta, os 5 s de verdade acabavam antes da última conferência
  await page.clock.pauseAt(new Date('2027-01-02T12:10:00-03:00'))
  await page.getByRole('button', { name: '+ comparar' }).first().click()
  const aviso = page.getByRole('status').filter({ hasText: 'Ver comparação' })
  await expect(aviso.getByText('Adicionado para comparar')).toBeVisible()
  await expect(aviso.getByText(exemplo.n)).toBeVisible()
  const cortados = await aviso.locator('p').evaluateAll((textos) =>
    textos.filter((t) => t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1).map((t) => t.textContent),
  )
  expect(cortados).toEqual([])
  const verLista = aviso.getByRole('link', { name: 'Ver comparação' })
  expect((await verLista.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  await expect(verLista).toHaveAttribute('href', '/lista?aba=comparar')
  // dá tempo de ler o nome e tocar no link
  await page.clock.runFor(4900)
  await expect(aviso).toBeVisible()
  await page.clock.runFor(200)
  await expect(aviso).toHaveCount(0)
})
