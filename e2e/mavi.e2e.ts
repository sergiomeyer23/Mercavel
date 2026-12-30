import { expect, test } from 'playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('Mavi monta a lista sem preço e só compara no clique', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Bora montar sua lista?' })).toBeVisible()
  await page.getByRole('button', { name: 'Montar com a Mavi' }).click()

  const dialogo = page.getByRole('dialog', { name: 'Mavi, assistente de compras do Mercavel' })
  await expect(dialogo).toBeVisible()

  await dialogo.getByLabel('Sua lista ou pergunta para a Mavi').fill('Oi mavi')
  await dialogo.getByRole('button', { name: 'Enviar' }).click()
  await expect(dialogo.getByText(/Que bom te ver por aqui/)).toBeVisible()

  await dialogo
    .getByLabel('Sua lista ou pergunta para a Mavi')
    .fill('arroz 5kg, feijão carioca 1kg, 2 leites, café 500g')
  await dialogo.getByRole('button', { name: 'Enviar' }).click()

  await expect(dialogo.getByText(/montei sua lista de compras/)).toBeVisible()
  await dialogo.getByRole('button', { name: 'Minha lista (4)' }).click()

  await expect(dialogo.getByRole('heading', { name: 'Minha lista de compras (4)' })).toBeVisible()
  await expect(dialogo.getByText(/Sem preço por enquanto/)).toBeVisible()
  await expect(dialogo.getByText('Total da lista por mercado')).toHaveCount(0)
  await expect(dialogo.getByText(/R\$/)).toHaveCount(0)

  const listaMavi = await page.evaluate(() => {
    const bruto = localStorage.getItem('mercavel:listas-genericas:v2')
    if (!bruto) return null
    const dados = JSON.parse(bruto) as {
      dados?: { listas?: { id: string; nome: string; itens: unknown[] }[] }
      listas?: { id: string; nome: string; itens: unknown[] }[]
    }
    const listas = dados.dados?.listas ?? dados.listas ?? []
    return listas.find((l) => l.id === 'lista-mavi') ?? null
  })
  expect(listaMavi?.nome).toBe('Lista da Mavi')
  expect(listaMavi?.itens).toHaveLength(4)

  await dialogo.getByRole('button', { name: 'Comparar preços nos mercados' }).click()
  await expect(dialogo.getByText('Menor preço de cada item')).toBeVisible()
  await expect(dialogo.getByText('Total da lista por mercado')).toBeVisible()
  await expect(dialogo.getByText(/Mais barato:/)).toBeVisible()
  await expect(dialogo.getByText(/Fonte:/).first()).toBeVisible()
  await expect(dialogo.getByText(/coletado em/).first()).toBeVisible()
  await expect(dialogo.getByRole('link', { name: 'Abrir minha lista de compras no Mercavel' })).toBeVisible()

  const cesta = await page.evaluate(() => JSON.parse(localStorage.getItem('cesta') ?? '[]') as unknown[])
  expect(cesta.length).toBeGreaterThan(0)
})
